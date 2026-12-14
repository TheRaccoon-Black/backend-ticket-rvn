const { ServiceService } = require('../services');
const { asyncHandler, ok, ApiError } = require('../utils');

class ServiceController {
  list = asyncHandler(async (req, res) => {
    const { services, meta } = await ServiceService.list(req.query);
    ok(res, { services }, 200, { meta });
  });

  get = asyncHandler(async (req, res) => {
    const service = await ServiceService.get(req.params.id);
    ok(res, { service });
  });

  create = asyncHandler(async (req, res) => {
    const service = await ServiceService.create(req.body);
    ok(res, { service }, 201);
  });

  update = asyncHandler(async (req, res) => {
    const service = await ServiceService.update(req.params.id, req.body);
    ok(res, { service });
  });

  delete = asyncHandler(async (req, res) => {
    const result = await ServiceService.delete(req.params.id);
    ok(res, result);
  });
}

module.exports = new ServiceController();
