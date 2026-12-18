const { TicketService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class TicketController {
  purchase = asyncHandler(async (req, res) => {
    const tickets = await TicketService.purchase(req.user.id, req.body);
    ok(res, { tickets }, 201);
  });

  mine = asyncHandler(async (req, res) => {
    const { tickets, meta } = await TicketService.listMine(req.user.id, req.query, req.query);
    ok(res, { tickets }, 200, { meta });
  });

  get = asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === 'ADMIN';
    const ticket = await TicketService.getMine(req.user.id, req.params.id, isAdmin);
    ok(res, { ticket });
  });

  adminList = asyncHandler(async (req, res) => {
    const { tickets, meta } = await TicketService.listAll(req.query, req.query);
    ok(res, { tickets }, 200, { meta });
  });

  verify = asyncHandler(async (req, res) => {
    const result = await TicketService.verifyByCode(req.body.code, req.user.id);
    ok(res, result);
  });
}

module.exports = new TicketController();
