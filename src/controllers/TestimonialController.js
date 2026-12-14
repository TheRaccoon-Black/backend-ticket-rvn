const { TestimonialService } = require('../services');
const { asyncHandler, ok } = require('../utils');

class TestimonialController {
  list = asyncHandler(async (req, res) => {
    const { testimonials, meta } = await TestimonialService.list(req.query);
    ok(res, { testimonials }, 200, { meta });
  });

  get = asyncHandler(async (req, res) => {
    const testimonial = await TestimonialService.get(req.params.id);
    ok(res, { testimonial });
  });

  adminCreate = asyncHandler(async (req, res) => {
    const testimonial = await TestimonialService.create(req.body);
    ok(res, { testimonial }, 201);
  });

  adminUpdate = asyncHandler(async (req, res) => {
    const testimonial = await TestimonialService.update(req.params.id, req.body);
    ok(res, { testimonial });
  });

  adminDelete = asyncHandler(async (req, res) => {
    const result = await TestimonialService.delete(req.params.id);
    ok(res, result);
  });
}

module.exports = new TestimonialController();
