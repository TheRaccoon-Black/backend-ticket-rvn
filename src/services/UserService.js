const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ApiError, parsePagination, paginateMeta } = require('../utils');

class UserService {
  async list(filters = {}, pagination = {}) {
    const where = {};
    if (filters.role) where.role = filters.role;
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const { page, perPage, offset } = parsePagination({
      page: filters.page,
      per_page: filters.per_page,
    });

    const [users, total] = await Promise.all([
      User.findAll({ where, skip: offset, take: perPage }),
      User.count({ where }),
    ]);

    return {
      users,
      meta: paginateMeta({ page, perPage, total }),
    };
  }

  async get(id) {
    const user = await User.findById(id);
    if (!user) throw ApiError.notFound('User not found');
    return user;
  }

  async create(data) {
    const existing = await User.findByEmail(data.email);
    if (existing) throw ApiError.conflict('Email already registered');

    const hashed = await bcrypt.hash(data.password, 10);
    const user = await User.create({
      name: data.name,
      email: data.email,
      password: hashed,
      role: data.role || 'USER',
      status: 'ACTIVE',
    });

    return user;
  }

  async update(id, data) {
    const user = await User.findById(id);
    if (!user) throw ApiError.notFound('User not found');

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.email !== undefined) {
      if (data.email !== user.email) {
        const existing = await User.findByEmail(data.email);
        if (existing && existing.id !== Number(id)) {
          throw ApiError.conflict('Email already in use');
        }
      }
      updateData.email = data.email;
    }
    if (data.password !== undefined) {
      updateData.password = await bcrypt.hash(data.password, 10);
    }
    if (data.avatar !== undefined) updateData.avatar = data.avatar;

    if (data.role !== undefined) updateData.role = data.role;
    if (data.status !== undefined) updateData.status = data.status;

    if (user.email === data.email && user.role === data.role) {
      // prevent admin from demoting/deactivating themselves
      if (data.role !== undefined && user.role === 'ADMIN' && data.role !== 'ADMIN') {
        throw ApiError.badRequest('Admin cannot change their own role');
      }
      if (data.status !== undefined && user.role === 'ADMIN' && data.status === 'DEACTIVATED') {
        throw ApiError.badRequest('Admin cannot deactivate their own account');
      }
    }

    return User.update(id, updateData);
  }

  async delete(id) {
    const user = await User.findById(id);
    if (!user) throw ApiError.notFound('User not found');
    if (user.role === 'ADMIN') {
      throw ApiError.badRequest('Cannot delete an admin user');
    }
    const { prisma } = require('../config/database');
    await prisma.user.delete({ where: { id: user.id } });
    return { deleted: true, id: Number(id) };
  }
}

module.exports = new UserService();
