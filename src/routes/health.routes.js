const express = require('express');
const { ok } = require('../utils');
const db = require('../config/database');

const router = express.Router();

router.get('/', (req, res) => {
  ok(res, {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

router.get('/db', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 as ok');
    ok(res, { db: 'connected', result: rows[0] });
  } catch (err) {
    res.status(503).json({
      success: false,
      error: { message: 'Database connection failed', details: err.message },
    });
  }
});

module.exports = router;
