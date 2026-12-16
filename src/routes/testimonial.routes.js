const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/TestimonialController');
const { authenticate, authorize, validate } = require('../middleware');
const { upload, fileToUrl } = require('../middleware/upload');

const router = express.Router();

// Multipart form-data sends field values as strings; avatar becomes a string
// path (/uploads/...) when uploaded as a file, so no URL validation is enforced.
const testimonialBody = z.object({
  name: z.string().min(2).max(200),
  role: z.string().max(200).optional().nullable(),
  content: z.string().min(1),
  avatar: z.string().min(1).optional().nullable(),
  rating: z.preprocess(
    (val) =>
      typeof val === 'string' && val.trim() === '' ? undefined : val,
    z.coerce.number().int().min(1).max(5).optional()
  ),
  isFeatured: z.preprocess(
    (val) =>
      val === 'true' || val === true
        ? true
        : val === 'false' || val === false
          ? false
          : val,
    z.boolean().optional()
  ),
});

// Parse avatar file upload into req.body.avatar (URL)
const parseAvatar = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    upload.single('avatar')(req, res, (err) => {
      if (err) return next(err);
      const url = fileToUrl(req);
      if (url) req.body.avatar = url;
      next();
    });
  } else {
    next();
  }
};

// Public: list
router.get('/', controller.list);

// Admin routes must be registered before `/:id`, otherwise `/admin` is
// captured by the parameterized route.
router.get(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  controller.list
);

// Public: get single
router.get(
  '/:id',
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.get
);

router.post(
  '/admin',
  authenticate,
  authorize('ADMIN'),
  parseAvatar,
  validate(testimonialBody),
  controller.adminCreate
);

router.patch(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  parseAvatar,
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  validate(testimonialBody.partial()),
  controller.adminUpdate
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  controller.adminDelete
);

module.exports = router;
