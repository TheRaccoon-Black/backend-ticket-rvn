const ContactMessage = require('../models/ContactMessage');
const { ApiError, parsePagination, paginateMeta } = require('../utils');

class ContactService {
  async list(filters = {}, pagination = {}) {
    const where = {};
    if (filters.is_read !== undefined) {
      where.isRead = filters.is_read === 'true' || filters.is_read === true;
    }

    const { page, perPage, offset } = parsePagination({
      page: filters.page,
      per_page: filters.per_page,
    });

    const [messages, total] = await Promise.all([
      ContactMessage.findMany({ where, skip: offset, take: perPage }),
      ContactMessage.count({ where }),
    ]);

    return { messages, meta: paginateMeta({ page, perPage, total }) };
  }

  async submit(data) {
    return ContactMessage.create({
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      subject: data.subject || null,
      message: data.message,
    });
  }

  async markAsRead(id) {
    const msg = await ContactMessage.findById(id);
    if (!msg) throw ApiError.notFound('Message not found');
    return ContactMessage.markAsRead(id);
  }

  async delete(id) {
    const msg = await ContactMessage.findById(id);
    if (!msg) throw ApiError.notFound('Message not found');
    return ContactMessage.delete(id);
  }
}

module.exports = new ContactService();
