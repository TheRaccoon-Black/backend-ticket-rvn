const { authenticate, authorize } = require('./auth');
const validate = require('./validate');
const { notFound, errorHandler } = require('./errorHandler');

module.exports = {
  authenticate,
  authorize,
  validate,
  notFound,
  errorHandler,
};
