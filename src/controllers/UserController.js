const { UserService } = require('../services');
const { asyncHandler, ok, ApiError } = require('../utils');

class UserController {
  list = asyncHandler(async (req, res) => {
    const { role, status, search, page, per_page } = req.query;
    const { users, meta } = await UserService.list(
      { role, status, search },
      { page, per_page }
    );
    ok(res, { users }, 200, { meta });
  });

  get = asyncHandler(async (req, res) => {
    const user = await UserService.get(req.params.id);
    ok(res, { user });
  });

  create = asyncHandler(async (req, res) => {
    const user = await UserService.create(req.body);
    ok(res, { user }, 201);
  });

  update = asyncHandler(async (req, res) => {
    const user = await UserService.update(req.params.id, req.body, req.user.id);
    ok(res, { user });
  });

  delete = asyncHandler(async (req, res) => {
    const result = await UserService.delete(req.params.id);
    ok(res, result);
  });

  stats = asyncHandler(async (req, res) => {
    const stats = await UserService.stats();
    ok(res, { stats });
  });
}

module.exports = new UserController();
