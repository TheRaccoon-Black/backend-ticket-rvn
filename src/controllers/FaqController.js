const { FaqService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class FaqController {
  list = asyncHandler(async (req, res) => {
    const faqs = await FaqService.list();
    ok(res, { faqs });
  });

  get = asyncHandler(async (req, res) => {
    const faq = await FaqService.get(req.params.id);
    ok(res, { faq });
  });

  adminCreate = asyncHandler(async (req, res) => {
    const faq = await FaqService.create(req.body);
    ok(res, { faq }, 201);
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const faq = await FaqService.update(req.params.id, req.body);
    ok(res, { faq });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await FaqService.delete(req.params.id);
    ok(res, result);
  });
}

module.exports = new FaqController();
