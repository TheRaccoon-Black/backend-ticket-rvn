const { ContactService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class ContactController {
  submit = asyncHandler(async (req, res) => {
    const msg = await ContactService.submit(req.body);
    ok(res, { message: 'Pesan terkirim. Kami akan segera menghubungi Anda.' }, 201);
  });

  adminList = asyncHandler(async (req, res) => {
    const { messages, meta } = await ContactService.list(req.query);
    ok(res, { messages }, 200, { meta });
  });

  adminMarkAsRead = asyncHandler(async (req, res) => {
    const msg = await ContactService.markAsRead(req.params.id);
    ok(res, { message: msg });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await ContactService.delete(req.params.id);
    ok(res, result);
  });
}

module.exports = new ContactController();
