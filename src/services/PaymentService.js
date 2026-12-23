const Payment = require('../models/Payment');
const { prisma } = require('../config/database');
const { ApiError, parsePagination, paginateMeta, logger } = require('../utils');
const midtrans = require('./midtrans');
const config = require('../config');
const crypto = require('crypto');

function generateOrderRef() {
  return crypto.randomUUID().replace(/-/g, '');
}

function parseTicketIds(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function activateTickets(ticketIds) {
  if (!ticketIds.length) return;
  await prisma.ticket.updateMany({
    where: { id: { in: ticketIds }, status: 'PENDING' },
    data: { status: 'ACTIVE' },
  });
}

async function expireTickets(ticketIds) {
  if (!ticketIds.length) return;
  // Cari eventClassId dari ticket ids untuk release kapasitas
  const tickets = await prisma.ticket.findMany({
    where: { id: { in: ticketIds }, status: { in: ['PENDING', 'ACTIVE'] } },
    select: { id: true, eventClassId: true },
  });
  if (!tickets.length) return;

  await prisma.ticket.updateMany({
    where: { id: { in: tickets.map((t) => t.id) } },
    data: { status: 'EXPIRED' },
  });

  // Group by eventClassId dan decrement soldCount
  const byClass = {};
  for (const t of tickets) {
    byClass[t.eventClassId] = (byClass[t.eventClassId] || 0) + 1;
  }
  await prisma.$transaction(
    Object.entries(byClass).map(([classId, count]) =>
      prisma.eventClass.update({
        where: { id: Number(classId) },
        data: { soldCount: { decrement: count } },
      })
    )
  );
}

class PaymentService {
  async createForTickets(userId, { eventClassId, ticketIds, amount, itemDetails }) {
    const orderRef = generateOrderRef();
    const expiryMin = config.midtrans.paymentExpiryMin;
    const expiredAt = new Date(Date.now() + expiryMin * 60 * 1000);

    let snapToken = null;
    let snapUrl = null;

    if (config.midtrans.clientId) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: Number(userId) },
          select: { name: true, email: true, phone: true },
        });
        const result = await midtrans.createSnapshot({
          orderRef,
          amountRupiah: amount,
          itemDetails,
          customer: user
            ? { id: String(user.id), name: user.name, email: user.email }
            : undefined,
        });
        snapToken = result.snapToken;
        snapUrl = result.snapUrl;
      } catch (err) {
        logger.error('Midtrans snapshot failed:', { orderRef, error: err.message });
        // Tetap buat payment, snapshot = null — admin bisa manual verify
      }
    }

    const payment = await Payment.create({
      orderRef,
      userId: Number(userId),
      amount,
      status: 'PENDING',
      expiredAt,
      ticketIds: JSON.stringify(ticketIds),
      snapToken,
      snapUrl,
      gatewayRef: orderRef,
    });

    return { payment: { ...payment, ticketIds: parseTicketIds(payment.ticketIds) }, snapUrl };
  }

  async handleWebhook(rawBody, headers) {
    if (!midtrans.verifyWebhookSignature(rawBody, headers['x-signature'] || '')) {
      logger.warn('Webhook signature verification failed');
      throw ApiError.unauthorized('Invalid webhook signature');
    }

    let payload;
    try {
      payload = JSON.parse(
        Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)
      );
    } catch {
      return { received: true, ignored: true };
    }

    const orderRef = payload.order_id;
    if (!orderRef) return { received: true, ignored: true };

    const payment = await Payment.findByOrderRef(orderRef);
    if (!payment) return { received: true, ignored: true };

    // Idempotency: hanya proses jika masih PENDING
    if (payment.status !== 'PENDING') {
      logger.info(`Webhook: payment ${orderRef} already ${payment.status}, ignoring`);
      return { received: true, idempotent: true };
    }

    const parsedIds = parseTicketIds(payment.ticketIds);
    const midStatus = payload.transaction_status || payload.status;

    if (midStatus === 'settle') {
      await activateTickets(parsedIds);
      await Payment.update(payment.id, {
        status: 'PAID',
        paidAt: payload.transaction_time ? new Date(payload.transaction_time) : new Date(),
      });
      logger.info(`Webhook: payment ${orderRef} → PAID`);
    } else if (midStatus === 'expire') {
      await expireTickets(parsedIds);
      await Payment.update(payment.id, { status: 'EXPIRED' });
      logger.info(`Webhook: payment ${orderRef} → EXPIRED`);
    } else if (midStatus === 'cancel' || midStatus === 'fail') {
      await expireTickets(parsedIds);
      await Payment.update(payment.id, { status: 'FAILED' });
      logger.info(`Webhook: payment ${orderRef} → FAILED`);
    }

    return { received: true };
  }

  async listMine(userId, filters = {}, pagination = {}) {
    const where = {};
    if (filters.status) where.status = filters.status;

    const { page, perPage, offset } = parsePagination(pagination);
    const [payments, total] = await Promise.all([
      Payment.findByUser(userId, where, { skip: offset, take: perPage }),
      Payment.countByUser(userId, where),
    ]);

    return { payments, meta: paginateMeta({ page, perPage, total }) };
  }

  async getMine(userId, paymentId, isAdmin = false) {
    const payment = await Payment.findById(paymentId);
    if (!payment) throw ApiError.notFound('Payment not found');
    if (!isAdmin && payment.user.id !== Number(userId)) {
      throw ApiError.forbidden("Cannot access another user's payment");
    }
    return { ...payment, ticketIds: parseTicketIds(payment.ticketIds) };
  }

  async listAll(filters = {}, pagination = {}) {
    const { page, perPage, offset } = parsePagination(pagination);
    const where = {};
    if (filters.status) where.status = filters.status;
    if (filters.userId) where.userId = Number(filters.userId);
    if (filters.orderRef) where.orderRef = String(filters.orderRef);

    const [payments, total] = await Promise.all([
      Payment.findManyAdmin(where, { skip: offset, take: perPage }),
      Payment.countManyAdmin(where),
    ]);

    return {
      payments: payments.map((p) => ({ ...p, ticketIds: parseTicketIds(p.ticketIds) })),
      meta: paginateMeta({ page, perPage, total }),
    };
  }

  async adminUpdate(paymentId, data) {
    const payment = await Payment.findById(paymentId);
    if (!payment) throw ApiError.notFound('Payment not found');

    if (payment.status !== 'PENDING') {
      throw ApiError.conflict(
        `Payment is already ${payment.status}, cannot update to ${data.status}`
      );
    }

    const parsedIds = parseTicketIds(payment.ticketIds);

    if (data.status === 'PAID') {
      await activateTickets(parsedIds);
      const updated = await Payment.update(paymentId, {
        status: 'PAID',
        paidAt: new Date(),
      });
      return { ...updated, ticketIds: parsedIds };
    }

    if (data.status === 'EXPIRED') {
      await expireTickets(parsedIds);
      const updated = await Payment.update(paymentId, { status: 'EXPIRED' });
      return { ...updated, ticketIds: parsedIds };
    }

    throw ApiError.badRequest('Invalid status value');
  }

  async refreshFromGateway(userId, paymentId, isAdmin = false) {
    const payment = await Payment.findById(paymentId);
    if (!payment) throw ApiError.notFound('Payment not found');
    if (!isAdmin && payment.user.id !== Number(userId)) {
      throw ApiError.forbidden("Cannot refresh another user's payment");
    }

    if (payment.status !== 'PENDING') {
      return { ...payment, ticketIds: parseTicketIds(payment.ticketIds), refreshed: false };
    }

    if (!config.midtrans.clientId || !payment.gatewayRef) {
      throw ApiError.badRequest(
        'Gateway not configured — use PATCH /payments/admin/:id to mark manually'
      );
    }

    const result = await midtrans.querySnapshotStatus(payment.gatewayRef);
    const parsedIds = parseTicketIds(payment.ticketIds);

    if (result.localStatus === 'PAID') {
      await activateTickets(parsedIds);
      const updated = await Payment.update(paymentId, {
        status: 'PAID',
        paidAt: result.paidAt || new Date(),
      });
      return { ...updated, ticketIds: parsedIds, refreshed: true };
    }

    if (result.localStatus === 'EXPIRED' || result.localStatus === 'FAILED') {
      await expireTickets(parsedIds);
      const updated = await Payment.update(paymentId, {
        status: result.localStatus,
      });
      return { ...updated, ticketIds: parsedIds, refreshed: true };
    }

    return { ...payment, ticketIds: parsedIds, refreshed: false, rawStatus: result.rawStatus };
  }
}

module.exports = new PaymentService();
