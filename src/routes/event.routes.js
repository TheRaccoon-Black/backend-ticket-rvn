const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/EventController');
const eventClassController = require('../controllers/EventClassController');
const eventGalleryController = require('../controllers/EventGalleryController');
const { authenticate, authorize, validate } = require('../middleware');
const { upload, fileToUrl } = require('../middleware/upload');

const router = express.Router();

const eventStatus = z.enum(['DRAFT', 'UPCOMING', 'ONGOING', 'PAST', 'CANCELLED']);

// Multipart form-data sends field values as strings, so numeric/boolean
// fields are coerced to keep both JSON and file-upload requests valid.
const eventBody = z.object({
  title: z.string().min(2).max(200),
  slug: z.string().min(2).max(220).optional(),
  description: z.string().min(1),
  coverImage: z.string().min(1).optional().nullable(),
  venue: z.string().min(1),
  eventDate: z.string().datetime(),
  status: eventStatus.optional(),
  isFeatured: z.preprocess(
    (val) =>
      val === 'true' || val === true
        ? true
        : val === 'false' || val === false
          ? false
          : val,
    z.boolean().optional()
  ),
  serviceId: z.preprocess(
    (val) =>
      typeof val === 'string' && val.trim() === ''
        ? null
        : val,
    z.coerce.number().int().positive().optional().nullable()
  ),
});

// Public: list events (hides DRAFT)
router.get('/', controller.list);

// Parse coverImage file upload into req.body.coverImage (URL)
const parseCoverImage = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    upload.single('coverImage')(req, res, (err) => {
      if (err) return next(err);
      const url = fileToUrl(req);
      if (url) req.body.coverImage = url;
      next();
    });
  } else {
    next();
  }
};

// Admin: full CRUD (must be defined before '/:slug' so they aren't swallowed)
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
  parseCoverImage,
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
  parseCoverImage,
  validate(eventBody.partial()),
  controller.adminUpdate
);

router.delete(
  '/admin/:id',
  authenticate,
  authorize('ADMIN'),
  controller.adminDelete
);

// Event class CRUD — must be defined before '/:slug' so 'admin' isn't swallowed
const classBody = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional().nullable(),
  location: z.string().max(200).optional().nullable(),
  benefits: z.preprocess(
    (val) => {
      if (Array.isArray(val)) return val;
      if (typeof val !== 'string') return val;
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* not JSON, fall through to comma-split */ }
      return val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    },
    z.array(z.string().max(200)).optional()
  ),
  price: z.coerce.number().int().nonnegative().optional(),
  capacity: z.coerce.number().int().nonnegative().optional().nullable(),
  image: z.string().min(1).optional().nullable(),
});

// Parse class image file upload into req.body.image (URL)
const parseClassImage = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    upload.single('image')(req, res, (err) => {
      if (err) return next(err);
      const url = fileToUrl(req);
      if (url) req.body.image = url;
      next();
    });
  } else {
    next();
  }
};

// Public: list classes for an event (hides DRAFT events)
router.get(
  '/:eventId/classes',
  eventClassController.list
);

// Admin: CRUD classes under an event
router.post(
  '/admin/:eventId/classes',
  authenticate,
  authorize('ADMIN'),
  parseClassImage,
  validate(classBody),
  eventClassController.adminCreate
);

router.patch(
  '/admin/classes/:classId',
  authenticate,
  authorize('ADMIN'),
  parseClassImage,
  validate(classBody.partial()),
  eventClassController.adminUpdate
);

router.delete(
  '/admin/classes/:classId',
  authenticate,
  authorize('ADMIN'),
  eventClassController.adminDelete
);

// Public: list gallery for an event (hides DRAFT events)
router.get('/:eventId/gallery', eventGalleryController.list);

// Admin: gallery CRUD under an event
const galleryBody = z.object({
  url: z.string().min(1).optional().nullable(),
  caption: z.string().max(200).optional().nullable(),
  sortOrder: z.coerce.number().int().optional(),
});

const parseGalleryImage = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    upload.single('image')(req, res, (err) => {
      if (err) return next(err);
      const url = fileToUrl(req);
      if (url) req.body.url = url;
      next();
    });
  } else {
    next();
  }
};

router.post(
  '/admin/:eventId/gallery',
  authenticate,
  authorize('ADMIN'),
  parseGalleryImage,
  validate(galleryBody),
  eventGalleryController.adminCreate
);

router.patch(
  '/admin/gallery/:galleryId',
  authenticate,
  authorize('ADMIN'),
  parseGalleryImage,
  validate(galleryBody.partial()),
  eventGalleryController.adminUpdate
);

router.delete(
  '/admin/gallery/:galleryId',
  authenticate,
  authorize('ADMIN'),
  eventGalleryController.adminDelete
);

// Public: get event by slug (last, so 'admin' isn't captured as a slug)
router.get('/:slug', controller.getBySlug);

module.exports = router;
