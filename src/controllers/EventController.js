const { EventService } = require('../services');
const { asyncHandler, ok, ApiError } = require('../utils');

class EventController {
  // Public: list events (hides DRAFT)
  list = asyncHandler(async (req, res) => {
    const { events, meta } = await EventService.list(req.query, false, req.query);
    ok(res, { events }, 200, { meta });
  });

  // Public: get event by slug
  getBySlug = asyncHandler(async (req, res) => {
    const event = await EventService.getBySlug(req.params.slug);
    ok(res, { event });
  });

  // Admin: list all events (includes DRAFT)
  adminList = asyncHandler(async (req, res) => {
    const { events, meta } = await EventService.list(req.query, true, req.query);
    ok(res, { events }, 200, { meta });
  });

  adminGet = asyncHandler(async (req, res) => {
    const event = await EventService.get(req.params.id, true);
    ok(res, { event });
  });

  adminCreate = asyncHandler(async (req, res) => {
    const event = await EventService.create(req.body);
    ok(res, { event }, 201);
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const event = await EventService.update(req.params.id, req.body);
    ok(res, { event });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await EventService.delete(req.params.id);
    ok(res, result);
  });
}

module.exports = new EventController();
