const { buildTicketPdf } = require('../utils/ticket-pdf');
const Ticket = require('../models/Ticket');
const EventClass = require('../models/EventClass');
const Event = require('../models/Event');
const { prisma } = require('../config/database');
const { ApiError, parsePagination, paginateMeta } = require('../utils');
const PaymentService = require('./PaymentService');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function parseJsonIds(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function generateTicketCode() {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

class TicketService {
  async purchase(userId, { eventClassId, quantity }) {
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      throw ApiError.badRequest('Quantity must be a positive integer');
    }

    const classData = await EventClass.findById(eventClassId);
    if (!classData) throw ApiError.notFound('Event class not found');

    const event = await Event.findById(classData.eventId);
    if (!event) throw ApiError.notFound('Event not found');

    if (['DRAFT', 'PAST', 'CANCELLED'].includes(event.status)) {
      throw ApiError.badRequest(
        `Cannot purchase tickets for a ${event.status} event`
      );
    }

    const remaining =
      classData.capacity === null ? Infinity : classData.capacity - classData.soldCount;
    if (qty > remaining) {
      throw ApiError.badRequest(
        classData.capacity === null
          ? 'Quantity exceeds available capacity'
          : `Only ${remaining} ticket(s) remaining in "${classData.name}"`
      );
    }

    const unitPrice = classData.price;
    const total = unitPrice * qty;

    let ticketIds = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        ticketIds = await prisma.$transaction(async (tx) => {
          const codes = Array.from({ length: qty }, () => generateTicketCode());
          const created = await tx.ticket.createMany({
            data: codes.map((code) => ({
              code,
              userId: Number(userId),
              eventClassId: Number(eventClassId),
              unitPrice,
              total: unitPrice,
              status: 'PENDING',
            })),
          });
          await tx.eventClass.update({
            where: { id: Number(eventClassId) },
            data: { soldCount: { increment: qty } },
          });
          return codes;
        });
        break;
      } catch (err) {
        if (attempt === 1 || !err.code || err.code !== 'P2002') {
          if (attempt === 1) throw ApiError.conflict('Could not generate unique ticket codes, please retry');
          continue;
        }
      }
    }

    const tickets = await prisma.ticket.findMany({
      where: { code: { in: ticketIds } },
      select: {
        id: true, code: true, userId: true, eventClassId: true,
        unitPrice: true, total: true, status: true,
        checkedInAt: true, checkedInBy: true, createdAt: true,
        user: { select: { id: true, name: true, email: true, avatar: true } },
        eventClass: {
          select: {
            id: true, name: true, price: true, capacity: true, soldCount: true,
            event: { select: { id: true, title: true, slug: true, status: true, eventDate: true, venue: true } },
          },
        },
      },
    });

    // Buat payment untuk semua ticket yang baru dibeli
    const ticketIdNums = tickets.map((t) => t.id);
    const itemDetails = tickets.map((t) => ({
      id: `ticket-${t.id}`,
      price: t.unitPrice,
      quantity: 1,
      name: `${classData.name} — ${event.title}`,
      category: 'ticketing',
    }));

    let payment = null;
    let snapUrl = null;
    try {
      const paymentResult = await PaymentService.createForTickets(userId, {
        eventClassId: Number(eventClassId),
        ticketIds: ticketIdNums,
        amount: total,
        itemDetails,
      });
      payment = { ...paymentResult.payment, ticketIds: paymentResult.payment.ticketIds };
      snapUrl = paymentResult.snapUrl;
    } catch (err) {
      // Payment gagal dibuat — ticket tetap PENDING, user bisa retry
      // (log error, biarkan user tahu payment gagal)
      console.error('Payment creation failed:', err.message);
    }

    return { tickets, payment, snapUrl };
  }

  async listMine(userId, filters = {}, pagination = {}) {
    const where = { userId: Number(userId) };
    if (filters.eventClassId) where.eventClassId = Number(filters.eventClassId);
    if (filters.status) where.status = filters.status;

    const { page, perPage, offset } = parsePagination(pagination);

    const [tickets, total] = await Promise.all([
      Ticket.findByUser(userId, where, { skip: offset, take: perPage }),
      Ticket.countByUser(userId, where),
    ]);

    return { tickets, meta: paginateMeta({ page, perPage, total }) };
  }

  async listAll(filters = {}, pagination = {}) {
    const { page, perPage, offset } = parsePagination(pagination);

    const where = {};
    if (filters.status) where.status = filters.status;
    if (filters.eventClassId) where.eventClassId = Number(filters.eventClassId);
    if (filters.userId) where.userId = Number(filters.userId);
    if (filters.code) {
      const code = String(filters.code).toUpperCase().replace(/-/g, '');
      where.code = { contains: code };
    }

    const [tickets, total] = await Promise.all([
      Ticket.findManyAdmin(where, { skip: offset, take: perPage }),
      Ticket.countManyAdmin(where),
    ]);

    return { tickets, meta: paginateMeta({ page, perPage, total }) };
  }

  async getMine(userId, ticketId, isAdmin = false) {
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) throw ApiError.notFound('Ticket not found');
    if (!isAdmin && ticket.user.id !== Number(userId)) {
      throw ApiError.forbidden("Cannot access another user's ticket");
    }
    return ticket;
  }

  async getPdf(req, userId, ticketId, canAccessAll = false) {
    const ticket = await this.getMine(userId, ticketId, canAccessAll);

    let payment = null;
    if (ticket.payments && ticket.payments.length) {
      payment = [...ticket.payments].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      )[0];
    }
    if (!payment) {
      const Payment = require('../models/Payment');
      const matches = await Payment.findByTicketId(ticket.id);
      payment = matches[0] || null;
    }

    const pdf = await buildTicketPdf({ req, ticket, payment });
    return { pdf, filename: `tiket-${ticket.code}.pdf` };
  }

  async uncheck(ticketId, adminId) {
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) throw ApiError.notFound('Ticket not found');
    if (ticket.status !== 'CHECKED_IN') {
      throw ApiError.badRequest('Ticket is not in CHECKED_IN state');
    }
    const updated = await Ticket.update(ticket.id, {
      status: 'ACTIVE',
      checkedInAt: null,
      checkedInBy: null,
    });
    return updated;
  }

  async verifyByCode(code, staffId) {
    const normalized = code.toUpperCase().replace(/-/g, '');
    const ticket = await Ticket.findByCode(normalized);
    if (!ticket) throw ApiError.notFound('Ticket not found');

    const event = await Event.findById(ticket.eventClass.event.id);
    if (!event) throw ApiError.notFound('Event not found');

    if (!['UPCOMING', 'ONGOING'].includes(event.status)) {
      throw ApiError.badRequest(
        `Event is ${event.status}; entry scanning is not available`
      );
    }

    if (ticket.status === 'PENDING') {
      throw ApiError.badRequest('Ticket has not been paid yet — cannot verify entry');
    }

    if (ticket.status === 'CHECKED_IN') {
      let staff = null;
      if (ticket.checkedInBy) {
        const User = require('../models/User');
        staff = await User.findById(ticket.checkedInBy);
      }
      return {
        ticket,
        alreadyCheckedIn: true,
        checkedInAt: ticket.checkedInAt,
        checkedInBy: staff,
        event,
        eventClass: ticket.eventClass,
      };
    }

    if (ticket.status === 'EXPIRED') {
      throw ApiError.badRequest('Ticket has expired (event cancelled or past)');
    }

    const updated = await Ticket.update(ticket.id, {
      status: 'CHECKED_IN',
      checkedInAt: new Date(),
      checkedInBy: staffId ?? null,
    });

    return { ticket: updated, alreadyCheckedIn: false, event, eventClass: ticket.eventClass };
  }
}

module.exports = new TicketService();
