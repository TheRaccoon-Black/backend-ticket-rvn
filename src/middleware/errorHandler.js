const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const config = require('../config');

// 404 handler
function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: {
      message: `Cannot ${req.method} ${req.originalUrl}`,
    },
  });
}

// Global error handler
function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;

  if (config.env === 'development') {
    logger.error('Error details:', {
      name: err.name,
      message: err.message,
      stack: err.stack,
      details: err.details,
    });
  } else {
    logger.error(err.message);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message: statusCode === 500 ? 'Internal server error' : err.message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}

module.exports = { notFound, errorHandler };
