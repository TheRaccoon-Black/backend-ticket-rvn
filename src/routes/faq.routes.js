const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/FaqController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const faqCategory = z.enum(['TICKETING', 'EVENTS', 'ACCOUNTS', 'PAYMENT', 'GENERAL']);

const faqBody = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  category: faqCategory.optional(),
  sortOrder: z.coerce.number().int().optional(),
});

// Public: list all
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
  validate(faqBody),
  controller.adminCreate
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(faqBody.partial()),
  controller.adminUpdate
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminDelete
);

module.exports = router;
