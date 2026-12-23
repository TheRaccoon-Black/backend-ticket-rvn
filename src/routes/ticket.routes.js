const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/TicketController');
const { authenticate, authorize, validate } = require('../middleware');
const { ApiError } = require('../utils');

const router = express.Router();

const purchaseBody = z.object({
  eventClassId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().max(10),
});

const ticketListQuery = z.object({
  eventClassId: z.coerce.number().int().positive().optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'CHECKED_IN', 'EXPIRED']).optional(),
  page: z.coerce.number().int().positive().optional(),
  per_page: z.coerce.number().int().positive().max(100).optional(),
});

const adminTicketListQuery = z.object({
  eventClassId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'CHECKED_IN', 'EXPIRED']).optional(),
  code: z.string().min(1).max(20).optional(),
  page: z.coerce.number().int().positive().optional(),
  per_page: z.coerce.number().int().positive().max(100).optional(),
});

const verifyBody = z.object({
  code: z.string().min(4).max(20),
});

// POST /tickets — user purchases tickets
router.post(
  '/',
  authenticate,
  validate(purchaseBody),
  controller.purchase
);

// GET /tickets — user's own tickets
router.get(
  '/',
  authenticate,
  validate(ticketListQuery, 'query'),
  controller.mine
);

// POST /tickets/verify — admin/staff scans a code
router.post(
  '/verify',
  authenticate,
  authorize('ADMIN', 'STAFF'),
  validate(verifyBody),
  controller.verify
);

// GET /tickets/admin — admin lists all tickets
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(adminTicketListQuery, 'query'),
  controller.adminList
);

// Admin: undo check-in (reset ticket to ACTIVE)
router.patch(
  '/admin/:id/uncheck',
  authenticate,
  authorize('ADMIN'),
  controller.adminUncheck
);

// GET /tickets/:id/download — download ticket PDF (owner or admin)
// Declared before /:id so it is not swallowed by the generic ticket route.
router.get(
  '/:id/download',
  authenticate,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.download
);

// GET /tickets/:id — owner or admin
router.get(
  '/:id',
  authenticate,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.get
);

module.exports = router;
