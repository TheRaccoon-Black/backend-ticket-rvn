const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  eventId: true,
  name: true,
  description: true,
  location: true,
  benefits: true,
  price: true,
  capacity: true,
  image: true,
  soldCount: true,
  event: { select: { id: true, title: true, slug: true, status: true, eventDate: true } },
  createdAt: true,
  updatedAt: true,
};

class EventClass {
  static async findById(id) {
    return prisma.eventClass.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findByEventId(eventId, where = {}) {
    return prisma.eventClass.findMany({
      where: { eventId: Number(eventId), ...where },
      select: publicFields,
      orderBy: { id: 'asc' },
    });
  }

  static async findUniqueByEventAndName(eventId, name) {
    return prisma.eventClass.findUnique({
      where: { eventId_name: { eventId: Number(eventId), name } },
      select: publicFields,
    });
  }

  static async create(data) {
    return prisma.eventClass.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.eventClass.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.eventClass.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = EventClass;
