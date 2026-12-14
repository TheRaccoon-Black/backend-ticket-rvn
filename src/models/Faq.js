const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  question: true,
  answer: true,
  category: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
};

class Faq {
  static async findById(id) {
    return prisma.faq.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findAll() {
    return prisma.faq.findMany({
      select: publicFields,
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  static async create(data) {
    return prisma.faq.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.faq.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.faq.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = Faq;
