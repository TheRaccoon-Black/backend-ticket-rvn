const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/ServiceController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const serviceBody = z.object({
  name: z.string().min(2).max(200),
  slug: z.string().min(2).max(220).optional(),
  description: z.string().optional().nullable(),
  icon: z.string().url().optional().nullable(),
});

// Public: list services
router.get('/', controller.list);

// Admin: full CRUD
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.list
);

router.post(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(serviceBody),
  controller.create
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(serviceBody.partial()),
  controller.update
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.delete
);

module.exports = router;
