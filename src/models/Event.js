const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  title: true,
  slug: true,
  description: true,
  coverImage: true,
  venue: true,
  eventDate: true,
  status: true,
  isFeatured: true,
  serviceId: true,
  service: true,
  ticketClasses: {
    select: {
      id: true,
      name: true,
      location: true,
      benefits: true,
      price: true,
      capacity: true,
      image: true,
      soldCount: true,
    },
  },
  gallery: {
    select: {
      id: true,
      url: true,
      caption: true,
      sortOrder: true,
    },
    orderBy: { sortOrder: 'asc' },
  },
  createdAt: true,
  updatedAt: true,
};

class Event {
  static async findBySlug(slug) {
    return prisma.event.findUnique({ where: { slug }, select: publicFields });
  }

  static async findById(id) {
    return prisma.event.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findMany({ where = {}, skip = 0, take = 10, orderBy = { eventDate: 'desc' } } = {}) {
    return prisma.event.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy,
    });
  }

  static async count({ where = {} } = {}) {
    return prisma.event.count({ where });
  }

  static async create(data) {
    return prisma.event.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.event.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.event.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = Event;
