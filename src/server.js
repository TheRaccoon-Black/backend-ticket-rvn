const app = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const { prisma, connect, disconnect } = require('./config/database');

const server = app.listen(config.port, () => {
  logger.info(`Server running on port ${config.port} [${config.env}]`);
  connect();
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', { error: err.message, stack: err.stack });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', { error: err.message, stack: err.stack });
  process.exit(1);
});

async function shutdown(signal) {
  logger.warn(`${signal} received, shutting down gracefully...`);
  server.close(async () => {
    await disconnect();
    logger.info('Server closed, Prisma disconnected.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
