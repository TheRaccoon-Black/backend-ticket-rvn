const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/CompanyController');
const { authenticate, authorize, validate } = require('../middleware');
const { upload, fileToUrl } = require('../middleware/upload');

const router = express.Router();

// Multipart form-data sends field values as strings; logo becomes a string
// path (/uploads/...) when uploaded as a file, so no URL validation is enforced.
const companyBody = z.object({
  name: z.string().min(1),
  tagline: z.string().optional().nullable(),
  about: z.string().optional().nullable(),
  logo: z.string().min(0).optional().nullable(),
  heroImage: z.string().min(0).optional().nullable(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  website: z.string().url().optional().nullable(),
  socialLinks: z.union([
    z.record(z.string()),
    z.string(),
    z.null(),
  ]).optional(),
  mission: z.string().optional().nullable(),
  vision: z.string().optional().nullable(),
});

// Parse logo + heroImage file uploads into req.body.logo / req.body.heroImage (URL)
const companyFiles = upload.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'heroImage', maxCount: 1 },
]);

const parseCompanyFiles = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    companyFiles(req, res, (err) => {
      if (err) return next(err);
      const logo = req.files?.logo?.[0];
      const hero = req.files?.heroImage?.[0];
      if (logo) req.body.logo = `/uploads/${logo.filename}`;
      if (hero) req.body.heroImage = `/uploads/${hero.filename}`;
      next();
    });
  } else {
    next();
  }
};

// Public: get company profile
router.get('/', controller.get);

// Admin
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.adminGet
);

// Company is a singleton seeded via `npm run seed`; it is created there,
// not via an API endpoint. Use PATCH to update it.
// Accepts both application/json and multipart/form-data (logo file upload).
router.patch(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  parseCompanyFiles,
  validate(companyBody.partial()),
  controller.adminUpdate
);

module.exports = router;
