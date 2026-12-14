const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/CompanyController');
const { authenticate, authorize, validate } = require('../middleware');

const router = express.Router();

const companyBody = z.object({
  name: z.string().min(1),
  tagline: z.string().optional().nullable(),
  about: z.string().optional().nullable(),
  logo: z.string().url().optional().nullable(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  website: z.string().url().optional().nullable(),
  socialLinks: z.record(z.string()).optional().nullable(),
  mission: z.string().optional().nullable(),
  vision: z.string().optional().nullable(),
  services: z.array(z.string().min(1)).optional().nullable(),
});

// Public: get company profile
router.get('/', controller.get);

// Admin
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.adminGet
);

router.post(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(companyBody),
  controller.adminCreate
);

router.patch(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  validate(companyBody.partial()),
  controller.adminUpdate
);

module.exports = router;
