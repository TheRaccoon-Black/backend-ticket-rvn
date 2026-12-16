const { CompanyService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class CompanyController {
  get = asyncHandler(async (req, res) => {
    const company = await CompanyService.get();
    ok(res, { company });
  });

  adminGet = asyncHandler(async (req, res) => {
    const company = await CompanyService.get();
    ok(res, { company });
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const company = await CompanyService.update(req.body);
    ok(res, { company });
  });
}

module.exports = new CompanyController();
