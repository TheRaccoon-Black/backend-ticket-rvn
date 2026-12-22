const crypto = require('crypto');
const config = require('../config');
const logger = require('../utils/logger');

const API_VERSION = '2022-10-01';

function authHeaders() {
  return {
    'x-api-key': config.midtrans.clientId,
    'API-Version': API_VERSION,
    'Content-Type': 'application/json',
  };
}

async function createSnapshot({ orderRef, amountRupiah, itemDetails, customer }) {
  const url = `${config.midtrans.apiBaseUrl}/snapshots`;
  const body = {
    order_id: orderRef,
    transaction_amount: amountRupiah * 100, // sen
    item_details: itemDetails,
  };
  if (customer) body.customer = customer;

  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) {
    logger.error('Midtrans snapshot error:', { status: res.status, data });
    throw new Error(`Midtrans snapshot failed: ${data.message || res.status}`);
  }

  const snapUrl = `${config.midtrans.snapBaseUrl}/${data.token}`;
  return { snapToken: data.token, snapUrl };
}

async function querySnapshotStatus(orderRef) {
  const url = `${config.midtrans.apiBaseUrl}/snapshots/${orderRef}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(),
  });

  const data = await res.json();
  if (!res.ok) {
    logger.error('Midtrans query snapshot error:', { status: res.status, data });
    throw new Error(`Midtrans query snapshot failed: ${data.message || res.status}`);
  }

  // Map Midtrans transaction_status → local
  const statusMap = {
    settle: 'PAID',
    expire: 'EXPIRED',
    cancel: 'FAILED',
    fail: 'FAILED',
    pending: 'PENDING',
  };
  return {
    rawStatus: data.transaction_status,
    localStatus: statusMap[data.transaction_status] || 'PENDING',
    paidAt: data.transaction_time ? new Date(data.transaction_time) : null,
  };
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  if (!signatureHeader || !config.midtrans.serverKey) return false;
  const sigs = signatureHeader.split(',');
  if (sigs.length < 2) return false;
  const sha256Sig = sigs[0].trim();
  const hmacSig = sigs[1].trim();

  const body = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const key = config.midtrans.serverKey;

  // SHA-256(body + key)
  const sha256 = crypto.createHash('sha256').update(body + key).digest('hex');
  // HMAC-SHA256(body, key)
  const hmac = crypto.createHmac('sha256', key).update(body).digest('hex');

  return sha256 === sha256Sig && hmac === hmacSig;
}

module.exports = { createSnapshot, querySnapshotStatus, verifyWebhookSignature };
