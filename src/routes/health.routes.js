const express = require('express');
const { ok } = require('../utils');
const { prisma } = require('../config/database');

const router = express.Router();

router.get('/', (req, res) => {
  ok(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

router.get('/db', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    ok(res, { db: 'connected' });
  } catch (err) {
    res.status(503).json({
      success: false,
      error: { message: 'Database connection failed', details: err.message },
    });
  }
});

module.exports = router;
