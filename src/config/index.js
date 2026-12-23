require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',

  db: {
    url: process.env.DATABASE_URL || 'mysql://root@localhost:3306/tiket',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  },

  midtrans: {
    clientId: process.env.MIDTRANS_CLIENT_ID || '',
    serverKey: process.env.MIDTRANS_SERVER_KEY || '',
    snapBaseUrl: process.env.MIDTRANS_SNAP_BASE_URL || 'https://snap.sandbox.midtrans.net',
    apiBaseUrl: process.env.MIDTRANS_API_BASE_URL || 'https://api.sandbox.midtrans.com',
    paymentExpiryMin: parseInt(process.env.PAYMENT_EXPIRY_MINUTES, 10) || 30,
  },
};

module.exports = config;
