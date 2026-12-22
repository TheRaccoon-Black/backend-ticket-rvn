const { AuthService, UserService } = require('../services');
const { asyncHandler, ok, ApiError } = require('../utils');

class AuthController {
  register = asyncHandler(async (req, res) => {
    const user = await AuthService.register(req.body);
    ok(res, { user: AuthService.sanitize(user) }, 201);
  });

  login = asyncHandler(async (req, res) => {
    const result = await AuthService.login(req.body);
    ok(res, result);
  });

  refresh = asyncHandler(async (req, res) => {
    const result = await AuthService.refreshToken(req.body.refreshToken);
    ok(res, result);
  });

  me = asyncHandler(async (req, res) => {
    ok(res, { user: req.user });
  });

  updateMe = asyncHandler(async (req, res) => {
    const { name, avatar } = req.body;
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (avatar !== undefined) updateData.avatar = avatar;

    const user = await UserService.updateMe(req.user.id, updateData);
    ok(res, { user: AuthService.sanitize(user) });
  });

  logout = asyncHandler(async (req, res) => {
    const result = await AuthService.logout(req.body.refreshToken);
    ok(res, result);
  });
}

module.exports = new AuthController();
