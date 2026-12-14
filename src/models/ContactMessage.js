const { prisma } = require('../config/database');

const publicFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  subject: true,
  message: true,
  isRead: true,
  createdAt: true,
};

class ContactMessage {
  static async findById(id) {
    return prisma.contactMessage.findUnique({
      where: { id: Number(id) },
      select: publicFields,
    });
  }

  static async findMany({ where = {}, skip = 0, take = 10 } = {}) {
    return prisma.contactMessage.findMany({
      where,
      select: publicFields,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
  }

  static async count({ where = {} } = {}) {
    return prisma.contactMessage.count({ where });
  }

  static async create(data) {
    return prisma.contactMessage.create({ data, select: publicFields });
  }

  static async markAsRead(id) {
    return prisma.contactMessage.update({
      where: { id: Number(id) },
      data: { isRead: true },
      select: publicFields,
    });
  }

  static async delete(id) {
    await prisma.contactMessage.delete({ where: { id: Number(id) } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = ContactMessage;
