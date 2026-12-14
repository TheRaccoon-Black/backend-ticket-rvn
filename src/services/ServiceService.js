const Service = require('../models/Service');
const { ApiError, parsePagination, paginateMeta, slugify } = require('../utils');
const { uniqueSlug } = require('../utils/slugify');
const { prisma } = require('../config/database');

class ServiceService {
  async list(filters = {}, pagination = {}) {
    const where = {};
    if (filters.search) {
      where.name = { contains: filters.search, mode: 'insensitive' };
    }

    const { page, perPage, offset } = parsePagination({
      page: filters.page,
      per_page: filters.per_page,
    });

    const [services, total] = await Promise.all([
      Service.findAll({ where, skip: offset, take: perPage }),
      Service.count({ where }),
    ]);

    return { services, meta: paginateMeta({ page, perPage, total }) };
  }

  async get(id) {
    const service = await Service.findById(id);
    if (!service) throw ApiError.notFound('Service not found');
    return service;
  }

  async create(data) {
    const slug = data.slug
      ? slugify(data.slug)
      : await uniqueSlug(prisma, 'service', data.name);

    const existing = await Service.findBySlug(slug);
    if (existing) throw ApiError.conflict('Service slug already exists');

    return Service.create({
      name: data.name,
      slug,
      description: data.description || null,
      icon: data.icon || null,
    });
  }

  async update(id, data) {
    const service = await Service.findById(id);
    if (!service) throw ApiError.notFound('Service not found');

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.icon !== undefined) updateData.icon = data.icon;

    if (data.slug !== undefined) {
      const newSlug = slugify(data.slug);
      const existing = await Service.findBySlug(newSlug);
      if (existing && existing.id !== Number(id)) {
        throw ApiError.conflict('Service slug already in use');
      }
      updateData.slug = newSlug;
    }

    return Service.update(id, updateData);
  }

  async delete(id) {
    const service = await Service.findById(id);
    if (!service) throw ApiError.notFound('Service not found');

    const result = await Service.delete(id);
    if (!result.deleted) {
      throw ApiError.conflict('Cannot delete service that has associated events');
    }
    return result;
  }
}

module.exports = new ServiceService();
