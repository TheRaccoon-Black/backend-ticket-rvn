const { TicketService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class TicketController {
  purchase = asyncHandler(async (req, res) => {
    const { tickets, payment, snapUrl } = await TicketService.purchase(req.user.id, req.body);
    ok(res, { tickets, payment, snapUrl }, 201);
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

  download = asyncHandler(async (req, res) => {
    const canAccessAll = req.user.role === 'ADMIN' || req.user.role === 'STAFF';
    const { pdf, filename } = await TicketService.getPdf(req, req.user.id, req.params.id, canAccessAll);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    res.send(pdf);
  });

  verify = asyncHandler(async (req, res) => {
    const result = await TicketService.verifyByCode(req.body.code, req.user.id);
    ok(res, result);
  });

  adminUncheck = asyncHandler(async (req, res) => {
    const ticket = await TicketService.uncheck(req.params.id, req.user.id);
    ok(res, { ticket });
  });
}

module.exports = new TicketController();
