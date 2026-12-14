const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/EventController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const eventStatus = z.enum(['DRAFT', 'UPCOMING', 'ONGOING', 'PAST', 'CANCELLED']);

const eventBody = z.object({
  title: z.string().min(2).max(200),
  slug: z.string().min(2).max(220).optional(),
  description: z.string().min(1),
  coverImage: z.string().url().optional().nullable(),
  venue: z.string().min(1),
  eventDate: z.string().datetime(),
  ticketPrice: z.number().int().nonnegative().optional().nullable(),
  status: eventStatus.optional(),
  isFeatured: z.boolean().optional(),
  serviceId: z.number().int().positive().optional().nullable(),
});

// Public: list events (hides DRAFT)
router.get('/', controller.list);

// Public: get event by slug
router.get('/:slug', controller.getBySlug);

// Admin: full CRUD
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.adminList
);

router.post(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(eventBody),
  controller.adminCreate
);

router.get(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminGet
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(eventBody.partial()),
  controller.adminUpdate
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminDelete
);

module.exports = router;
