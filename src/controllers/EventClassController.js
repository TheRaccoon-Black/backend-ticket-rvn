const { EventClassService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class EventClassController {
  list = asyncHandler(async (req, res) => {
    const { classes } = await EventClassService.listByEvent(req.params.eventId);
    ok(res, { classes });
  });

  adminCreate = asyncHandler(async (req, res) => {
    const eventClass = await EventClassService.create(req.params.eventId, req.body);
    ok(res, { eventClass }, 201);
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const eventClass = await EventClassService.update(req.params.classId, req.body);
    ok(res, { eventClass });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await EventClassService.delete(req.params.classId);
    ok(res, result);
  });
}

module.exports = new EventClassController();
