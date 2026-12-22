const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/PaymentController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const paymentStatusEnum = z.enum(['PENDING', 'PAID', 'EXPIRED', 'FAILED']);

const myListQuery = z.object({
  status: paymentStatusEnum.optional(),
  page: z.coerce.number().int().positive().optional(),
  per_page: z.coerce.number().int().positive().max(100).optional(),
});

const adminListQuery = z.object({
  status: paymentStatusEnum.optional(),
  userId: z.coerce.number().int().positive().optional(),
  orderRef: z.string().min(1).max(100).optional(),
  page: z.coerce.number().int().positive().optional(),
  per_page: z.coerce.number().int().positive().max(100).optional(),
});

const adminUpdateSchema = z
  .object({
    status: z.enum(['PAID', 'EXPIRED']),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'status is required' });

// GET /payments — user's own payments
router.get(
  '/',
  authenticate,
  validate(myListQuery, 'query'),
  controller.mine
);

// POST /payments/webhook — Midtrans callback (no auth, raw body)
router.post(
  '/webhook',
  controller.webhook
);

// GET /payments/admin — all payments (ADMIN only)
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(adminListQuery, 'query'),
  controller.adminList
);

// PATCH /payments/admin/:id — admin manual verify
router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  validate(adminUpdateSchema),
  controller.adminUpdate
);

// POST /payments/:id/refresh — poll gateway for status
router.post(
  '/:id/refresh',
  authenticate,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.refresh
);

// GET /payments/:id — owner or admin
router.get(
  '/:id',
  authenticate,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.get
);

module.exports = router;
