const { ApiError, ok } = require('../utils');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const data = req[source];
    const parsed = schema.safeParse(data ?? {});

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }

    req[source] = parsed.data;
    next();
  };
}

module.exports = validate;
