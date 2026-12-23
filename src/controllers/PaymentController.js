const { PaymentService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class PaymentController {
  mine = asyncHandler(async (req, res) => {
    const { payments, meta } = await PaymentService.listMine(req.user.id, req.query, req.query);
    ok(res, { payments }, 200, { meta });
  });

  get = asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === 'ADMIN';
    const payment = await PaymentService.getMine(req.user.id, req.params.id, isAdmin);
    ok(res, { payment });
  });

  adminList = asyncHandler(async (req, res) => {
    const { payments, meta } = await PaymentService.listAll(req.query, req.query);
    ok(res, { payments }, 200, { meta });
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const payment = await PaymentService.adminUpdate(req.params.id, req.body);
    ok(res, { payment });
  });

  refresh = asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === 'ADMIN';
    const payment = await PaymentService.refreshFromGateway(
      req.user.id,
      req.params.id,
      isAdmin
    );
    ok(res, { payment });
  });

  webhook = asyncHandler(async (req, res) => {
    // rawBody tersedia karena express.raw() di-mount di app.js
    const result = await PaymentService.handleWebhook(req.body, req.headers);
    ok(res, result);
  });
}

module.exports = new PaymentController();
