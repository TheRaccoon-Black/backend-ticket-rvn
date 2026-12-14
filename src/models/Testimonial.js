const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  role: true,
  content: true,
  avatar: true,
  rating: true,
  isFeatured: true,
  createdAt: true,
  updatedAt: true,
};

class Testimonial {
  static async findById(id) {
    return prisma.testimonial.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findMany({ where = {}, skip = 0, take = 10 } = {}) {
    return prisma.testimonial.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { id: 'desc' },
    });
  }

  static async count({ where = {} } = {}) {
    return prisma.testimonial.count({ where });
  }

  static async create(data) {
    return prisma.testimonial.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.testimonial.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.testimonial.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = Testimonial;
