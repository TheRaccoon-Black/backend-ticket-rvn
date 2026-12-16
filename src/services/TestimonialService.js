const Testimonial = require('../models/Testimonial');
const { ApiError, parsePagination, paginateMeta } = require('../utils');

class TestimonialService {
  async list(filters = {}, pagination = {}) {
    const where = {};
    if (
      filters.featured === 'true' ||
      filters.featured === true
    ) {
      where.isFeatured = true;
    } else if (
      filters.featured === 'false' ||
      filters.featured === false
    ) {
      where.isFeatured = false;
    }

    const { page, perPage, offset } = parsePagination({
      page: filters.page,
      per_page: filters.per_page,
    });

    const [testimonials, total] = await Promise.all([
      Testimonial.findMany({ where, skip: offset, take: perPage }),
      Testimonial.count({ where }),
    ]);

    return { testimonials, meta: paginateMeta({ page, perPage, total }) };
  }

  async get(id) {
    const testimonial = await Testimonial.findById(id);
    if (!testimonial) throw ApiError.notFound('Testimonial not found');
    return testimonial;
  }

  async create(data) {
    return Testimonial.create({
      name: data.name,
      role: data.role || null,
      content: data.content,
      avatar: data.avatar || null,
      rating: data.rating || 5,
      isFeatured: data.isFeatured || false,
    });
  }

  async update(id, data) {
    const testimonial = await Testimonial.findById(id);
    if (!testimonial) throw ApiError.notFound('Testimonial not found');

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.content !== undefined) updateData.content = data.content;
    if (data.avatar !== undefined) updateData.avatar = data.avatar;
    if (data.rating !== undefined) updateData.rating = data.rating;
    if (data.isFeatured !== undefined) updateData.isFeatured = data.isFeatured;

    return Testimonial.update(id, updateData);
  }

  async delete(id) {
    const testimonial = await Testimonial.findById(id);
    if (!testimonial) throw ApiError.notFound('Testimonial not found');
    return Testimonial.delete(id);
  }
}

module.exports = new TestimonialService();
