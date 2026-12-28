const { EventGalleryService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class EventGalleryController {
  list = asyncHandler(async (req, res) => {
    const { gallery } = await EventGalleryService.listByEvent(req.params.eventId);
    ok(res, { gallery });
  });

  adminCreate = asyncHandler(async (req, res) => {
    const galleryItem = await EventGalleryService.create(req.params.eventId, req.body);
    ok(res, { galleryItem }, 201);
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const galleryItem = await EventGalleryService.update(req.params.galleryId, req.body);
    ok(res, { galleryItem });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await EventGalleryService.delete(req.params.galleryId);
    ok(res, result);
  });
}

module.exports = new EventGalleryController();
