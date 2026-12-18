const Event = require('../models/Event');
const { ApiError, parsePagination, paginateMeta } = require('../utils');
const { uniqueSlug, slugify } = require('../utils/slugify');
const { prisma } = require('../config/database');
const EventClassService = require('./EventClassService');

class EventService {
  async list(filters = {}, isAdmin = false, pagination = {}) {
    const where = {};

    if (isAdmin) {
      if (filters.status) where.status = filters.status;
    } else {
      where.status = { not: 'DRAFT' };
      if (filters.status) where.status = filters.status;
    }

    if (filters.featured === 'true' || filters.featured === true) {
      where.isFeatured = true;
    }

    if (filters.service) {
      where.service = { slug: filters.service };
    }

    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search } },
        { venue: { contains: filters.search } },
      ];
    }

    const { page, perPage, offset } = parsePagination({
      page: filters.page,
      per_page: filters.per_page,
    });

    const [events, total] = await Promise.all([
      Event.findMany({ where, skip: offset, take: perPage }),
      Event.count({ where }),
    ]);

    return { events, meta: paginateMeta({ page, perPage, total }) };
  }

  async getBySlug(slug) {
    const event = await Event.findBySlug(slug);
    if (!event || event.status === 'DRAFT') {
      throw ApiError.notFound('Event not found');
    }
    return event;
  }

  async get(id, isAdmin = false) {
    const event = await Event.findById(id);
    if (!event) throw ApiError.notFound('Event not found');
    if (!isAdmin && event.status === 'DRAFT') {
      throw ApiError.notFound('Event not found');
    }
    return event;
  }

  async create(data) {
    const slug = data.slug
      ? slugify(data.slug)
      : await uniqueSlug(prisma, 'event', data.title);

    const existing = await Event.findBySlug(slug);
    if (existing) throw ApiError.conflict('Event slug already exists');

    return Event.create({
      title: data.title,
      slug,
      description: data.description,
      coverImage: data.coverImage || null,
      venue: data.venue,
      eventDate: new Date(data.eventDate),
      status: data.status || 'DRAFT',
      isFeatured: data.isFeatured || false,
      serviceId: data.serviceId ?? null,
    });
  }

  async update(id, data) {
    const event = await Event.findById(id);
    if (!event) throw ApiError.notFound('Event not found');

    const updateData = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.coverImage !== undefined) updateData.coverImage = data.coverImage;
    if (data.venue !== undefined) updateData.venue = data.venue;
    if (data.eventDate !== undefined) updateData.eventDate = new Date(data.eventDate);
    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === 'CANCELLED') {
        await EventClassService.expireTicketsForEvent(id);
      }
    }
    if (data.isFeatured !== undefined) updateData.isFeatured = data.isFeatured;
    if (data.serviceId !== undefined) updateData.serviceId = data.serviceId;

    if (data.slug !== undefined) {
      const newSlug = slugify(data.slug);
      const existing = await Event.findBySlug(newSlug);
      if (existing && existing.id !== Number(id)) {
        throw ApiError.conflict('Event slug already in use');
      }
      updateData.slug = newSlug;
    }

    return Event.update(id, updateData);
  }

  async delete(id) {
    const event = await Event.findById(id);
    if (!event) throw ApiError.notFound('Event not found');
    return Event.delete(id);
  }
}

module.exports = new EventService();
