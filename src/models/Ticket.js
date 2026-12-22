const { prisma } = require('../config/database');

const userSelect = { select: { id: true, name: true, email: true, avatar: true } };
const eventSelect = {
  select: { id: true, title: true, slug: true, status: true, eventDate: true, venue: true },
};
const classSelect = {
  select: {
    id: true,
    name: true,
    price: true,
    capacity: true,
    soldCount: true,
    event: eventSelect,
  },
};

const publicFields = {
  id: true,
  code: true,
  unitPrice: true,
  total: true,
  status: true,
  checkedInAt: true,
  checkedInBy: true,
  createdAt: true,
  user: userSelect,
  eventClass: classSelect,
};

class Ticket {
  static async findById(id) {
    return prisma.ticket.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findByCode(code) {
    return prisma.ticket.findUnique({
      where: { code: String(code).toUpperCase() },
      select: publicFields,
    });
  }

  static async findByUser(userId, where = {}, { skip = 0, take } = {}) {
    return prisma.ticket.findMany({
      where: { userId: Number(userId), ...where },
      select: publicFields,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
  }

  static async countByUser(userId, where = {}) {
    return prisma.ticket.count({ where: { userId: Number(userId), ...where } });
  }

  static async findManyAdmin(where = {}, { skip = 0, take } = {}) {
    return prisma.ticket.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
  }

  static async countManyAdmin(where = {}) {
    return prisma.ticket.count({ where });
  }

  static async update(id, data) {
    return prisma.ticket.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async markExpiredForEventClass(eventClassId) {
    return prisma.ticket.updateMany({
      where: { eventClassId: Number(eventClassId), status: { in: ['ACTIVE', 'PENDING'] } },
      data: { status: 'EXPIRED' },
    });
  }

  static async findFullById(id) {
    return prisma.ticket.findUnique({ where: { id: Number(id) }, select: publicFields });
  }
}

module.exports = Ticket;
