const { prisma } = require('../config/database');

const userSelect = { select: { id: true, name: true, email: true, avatar: true } };
const eventSelect = {
  select: { id: true, title: true, slug: true, status: true, eventDate: true, venue: true },
};
const classSelect = {
  select: { id: true, name: true, price: true, capacity: true, soldCount: true, event: eventSelect },
};
const ticketSelect = {
  select: {
    id: true,
    code: true,
    status: true,
    unitPrice: true,
    total: true,
    createdAt: true,
    eventClass: classSelect,
  },
};

const publicFields = {
  id: true,
  orderRef: true,
  amount: true,
  status: true,
  snapUrl: true,
  paidAt: true,
  expiredAt: true,
  ticketIds: true,
  createdAt: true,
  updatedAt: true,
  user: userSelect,
  tickets: ticketSelect,
};

function parseTicketIds(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializePayment(p) {
  if (!p) return null;
  return { ...p, ticketIds: parseTicketIds(p.ticketIds) };
}

class Payment {
  static async findById(id) {
    return prisma.payment.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findByOrderRef(orderRef) {
    return prisma.payment.findUnique({
      where: { orderRef: String(orderRef) },
      select: publicFields,
    });
  }

  static async findByTicketId(ticketId) {
    const target = Number(ticketId);
    const rows = await prisma.payment.findMany({
      select: publicFields,
      orderBy: { createdAt: 'desc' },
    });
    return rows
      .filter((p) => {
        const ids = parseTicketIds(p.ticketIds);
        return ids.map(Number).includes(target);
      })
      .map(serializePayment);
  }

  static async findByUser(userId, where = {}, { skip = 0, take } = {}) {
    const rows = await prisma.payment.findMany({
      where: { userId: Number(userId), ...where },
      select: publicFields,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(serializePayment);
  }

  static async countByUser(userId, where = {}) {
    return prisma.payment.count({ where: { userId: Number(userId), ...where } });
  }

  static async findManyAdmin(where = {}, { skip = 0, take } = {}) {
    const rows = await prisma.payment.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(serializePayment);
  }

  static async countManyAdmin(where = {}) {
    return prisma.payment.count({ where });
  }

  static async update(id, data) {
    return prisma.payment.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async updateMany(where, data) {
    return prisma.payment.updateMany({ where, data });
  }

  static async create(data) {
    const row = await prisma.payment.create({ data });
    return serializePayment(row);
  }
}

module.exports = Payment;
