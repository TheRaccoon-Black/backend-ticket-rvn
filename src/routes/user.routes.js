const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/UserController');
const { authenticate, authorize, validate } = require('../middleware');
const { ApiError } = require('../utils');

const router = express.Router();

const roleEnum = z.enum(['USER', 'ADMIN']);
const statusEnum = z.enum(['ACTIVE', 'DEACTIVATED']);

const listQuerySchema = z.object({
  role: roleEnum.optional(),
  status: statusEnum.optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  per_page: z.coerce.number().int().positive().max(100).optional(),
});

const createSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  role: roleEnum.optional(),
  avatar: z.string().url().optional(),
});

const updateSchema = z
  .object({
    name: z.string().min(2).max(100).optional(),
    email: z.string().email().optional(),
    password: z.string().min(8).max(72).optional(),
    role: roleEnum.optional(),
    status: statusEnum.optional(),
    avatar: z.string().url().optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

// List users — admin only, supports filtering and pagination
router.get(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate(listQuerySchema, 'query'),
  controller.list
);

// Create user — admin only
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate(createSchema),
  controller.create
);

// Get single user — admin can view any, user can view self
router.get(
  '/:id',
  authenticate,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  async (req, res, next) => {
    if (req.user.role !== 'ADMIN' && req.user.id !== Number(req.params.id)) {
      return next(ApiError.forbidden('Cannot access another user'));
    }
    next();
  },
  controller.get
);

// Update user — admin can update any; user can update their own (name, email, password, avatar only)
router.patch(
  '/:id',
  authenticate,
  validate(updateSchema),
  async (req, res, next) => {
    if (req.user.role !== 'ADMIN' && req.user.id !== Number(req.params.id)) {
      return next(ApiError.forbidden('Cannot update another user'));
    }
    // non-admin can only update their own fields
    if (req.user.role !== 'ADMIN') {
      const forbidden = ['role', 'status'];
      for (const key of forbidden) {
        delete req.body[key];
      }
    }
    next();
  },
  controller.update
);

// Delete user — admin only, cannot delete self
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req, res, next) => {
    if (req.user.id === Number(req.params.id)) {
      return next(ApiError.badRequest('Cannot delete your own account'));
    }
    next();
  },
  controller.delete
);

module.exports = router;
