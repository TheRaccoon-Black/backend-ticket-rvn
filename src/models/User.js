const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  avatar: true,
  createdAt: true,
  updatedAt: true,
};

class User {
  static async findByEmail(email) {
    return prisma.user.findUnique({ where: { email } });
  }

  static async findById(id) {
    return prisma.user.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async create(data) {
    return prisma.user.create({ data, select: publicFields });
  }

  static async update(id, data) {
    return prisma.user.update({
      where: { id: Number(id) },
      data,
      select: publicFields,
    });
  }

  static async findAll({ where = {}, skip = 0, take = 10 } = {}) {
    return prisma.user.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { id: 'desc' },
    });
  }

  static async count({ where = {} } = {}) {
    return prisma.user.count({ where });
  }
}

module.exports = User;
