const { AuthService } = require('../services');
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

  logout = asyncHandler(async (req, res) => {
    const result = await AuthService.logout(req.body.refreshToken);
    ok(res, result);
  });
}

module.exports = new AuthController();
