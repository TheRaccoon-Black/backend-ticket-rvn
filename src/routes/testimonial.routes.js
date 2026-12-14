const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/TestimonialController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const testimonialBody = z.object({
  name: z.string().min(2).max(200),
  role: z.string().max(200).optional().nullable(),
  content: z.string().min(1),
  avatar: z.string().url().optional().nullable(),
  rating: z.number().int().min(1).max(5).optional(),
  isFeatured: z.boolean().optional(),
});

// Public: list
router.get('/', controller.list);

// Public: get single
router.get('/:id', controller.get);

// Admin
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
  validate(testimonialBody),
  controller.adminCreate
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(testimonialBody.partial()),
  controller.adminUpdate
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminDelete
);

module.exports = router;
