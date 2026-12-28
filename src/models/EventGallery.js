const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  eventId: true,
  url: true,
  caption: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
};

class EventGallery {
  static async findById(id) {
    return prisma.eventGallery.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findByEventId(eventId, where = {}) {
    return prisma.eventGallery.findMany({
      where: { eventId: Number(eventId), ...where },
      select: publicFields,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  static async findDuplicateUrl(eventId, url, excludeId = null) {
    return prisma.eventGallery.findFirst({
      where: {
        eventId: Number(eventId),
        url,
        ...(excludeId ? { NOT: { id: Number(excludeId) } } : {}),
      },
      select: { id: true },
    });
  }

  static async create(data) {
    return prisma.eventGallery.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.eventGallery.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.eventGallery.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = EventGallery;
