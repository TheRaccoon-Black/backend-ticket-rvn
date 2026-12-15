const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/ServiceController');
const { authenticate, authorize, validate } = require('../middleware');
const { upload, fileToUrl } = require('../middleware/upload');

const router = express.Router();

// Multipart form-data sends field values as strings; icon becomes a string
// path (/uploads/...) when uploaded as a file, so no URL validation is enforced.
const serviceBody = z.object({
  name: z.string().min(2).max(200),
  slug: z.string().min(2).max(220).optional(),
  description: z.string().optional().nullable(),
  icon: z.string().min(1).optional().nullable(),
});

// Parse icon file upload into req.body.icon (URL)
const parseIcon = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    upload.single('icon')(req, res, (err) => {
      if (err) return next(err);
      const url = fileToUrl(req);
      if (url) req.body.icon = url;
      next();
    });
  } else {
    next();
  }
};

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
  parseIcon,
  validate(serviceBody),
  controller.create
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  parseIcon,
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
