const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/ContactController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const contactBody = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  phone: z.string().max(20).optional(),
  subject: z.string().max(200).optional(),
  message: z.string().min(10),
});

// Public: submit
router.post('/', validate(contactBody), controller.submit);

// Admin
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.adminList
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminMarkAsRead
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminDelete
);

module.exports = router;
