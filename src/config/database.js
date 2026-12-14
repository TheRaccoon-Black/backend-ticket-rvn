const { PrismaClient } = require('../generated/prisma');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

async function connect() {
  await prisma.$connect();
  console.log('[DB] Prisma connected');
}

async function disconnect() {
  await prisma.$disconnect();
  console.log('[DB] Prisma disconnected');
}

module.exports = { prisma, connect, disconnect };
