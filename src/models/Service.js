const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  slug: true,
  description: true,
  icon: true,
  createdAt: true,
  updatedAt: true,
};

class Service {
  static async findBySlug(slug) {
    return prisma.service.findUnique({ where: { slug } });
  }

  static async findById(id) {
    return prisma.service.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findAll({ where = {}, skip = 0, take = 50 } = {}) {
    return prisma.service.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { name: 'asc' },
    });
  }

  static async count({ where = {} } = {}) {
    return prisma.service.count({ where });
  }

  static async create(data) {
    return prisma.service.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.service.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    const service = await prisma.service.findUnique({
      where: { id: Number(id) },
      include: { _count: { select: { events: true } } },
    });
    if (service && service._count.events > 0) {
      return { deleted: false, reason: 'has_events' };
    }
    await prisma.service.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = Service;
