const Faq = require('../models/Faq');
const { ApiError } = require('../utils');

class FaqService {
  async list() {
    return Faq.findAll();
  }

  async get(id) {
    const faq = await Faq.findById(id);
    if (!faq) throw ApiError.notFound('FAQ not found');
    return faq;
  }

  async create(data) {
    return Faq.create({
      question: data.question,
      answer: data.answer,
      category: data.category || 'GENERAL',
      sortOrder: data.sortOrder || 0,
    });
  }

  async update(id, data) {
    const faq = await Faq.findById(id);
    if (!faq) throw ApiError.notFound('FAQ not found');

    const updateData = {};
    if (data.question !== undefined) updateData.question = data.question;
    if (data.answer !== undefined) updateData.answer = data.answer;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

    return Faq.update(id, updateData);
  }

  async delete(id) {
    const faq = await Faq.findById(id);
    if (!faq) throw ApiError.notFound('FAQ not found');
    return Faq.delete(id);
  }
}

module.exports = new FaqService();
