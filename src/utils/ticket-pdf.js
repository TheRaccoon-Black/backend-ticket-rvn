const path = require('path');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');

const FONT_DIR = path.join(__dirname, 'fonts');
const FONT_DISPLAY = path.join(FONT_DIR, 'Fraunces.ttf');
const FONT_MONO = path.join(FONT_DIR, 'JetBrainsMono-Regular.ttf');

// Palette mirrors the frontend theme (frontend/src/styles.css)
const C = {
  bg: '#faf8f5',
  bgAlt: '#f0ede8',
  ink: '#1a1a1a',
  inkSoft: '#5a5a5a',
  inkMuted: '#8a8a8a',
  inkFaint: '#b0aaa0',
  accent: '#c84b00',
  accentLight: '#e86a20',
  accentSoft: '#fef3eb',
  border: '#e0dcd5',
  white: '#ffffff',
};

const STATUS_LABEL = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  CHECKED_IN: 'CHECKED IN',
  EXPIRED: 'EXPIRED',
};

const STATUS_BADGE = {
  PENDING: { bg: '#fef3eb', fg: '#92400e', border: '#f0d3c0' },
  ACTIVE: { bg: '#f0faf5', fg: '#15803d', border: '#bbf7d0' },
  CHECKED_IN: { bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe' },
  EXPIRED: { bg: '#fef2f2', fg: '#dc2626', border: '#fecaca' },
};

const PAYMENT_LABEL = {
  PENDING: 'Pending',
  PAID: 'Paid',
  EXPIRED: 'Expired',
  FAILED: 'Failed',
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatDateTime(d) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function formatDateShort(d) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
}

function formatRupiah(amount) {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

function benefitsText(benefits) {
  if (Array.isArray(benefits)) {
    const items = benefits
      .map((b) => (typeof b === 'object' && b ? b.name || b.label || b.title : b))
      .filter(Boolean)
      .map(String)
      .join(', ');
    return items || null;
  }
  if (typeof benefits === 'string') return benefits || null;
  return null;
}

async function qrPngBuffer(text, size) {
  return QRCode.toBuffer(text, {
    type: 'png',
    width: size,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: C.ink, light: C.white },
  });
}

function drawStatusBadge(doc, status, x, y) {
  const style = STATUS_BADGE[status] || { bg: C.bgAlt, fg: C.inkMuted, border: C.border };
  const label = STATUS_LABEL[status] || status;
  doc.font('Mono').fontSize(7.5);
  const textW = doc.widthOfString(label);
  const bw = textW + 16;
  const bh = 16;
  doc.roundedRect(x, y, bw, bh, 8).fill(style.bg).lineWidth(0.75).strokeColor(style.border).stroke();
  doc.fillColor(style.fg).text(label, x + 8, y + 4.5, { lineBreak: false });
  return { w: bw, h: bh };
}

function drawPerforation(doc, x, yTop, yBottom, notchColor) {
  // Dashed vertical perforation line
  doc.save();
  doc.dash(3, { space: 4 }).lineWidth(1).strokeColor(C.border);
  doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
  doc.restore();
  // Circular notches at top & bottom edges
  doc.circle(x, yTop, 6).fill(notchColor);
  doc.circle(x, yBottom, 6).fill(notchColor);
}

async function buildTicketPdf({ req, ticket, payment }) {
  const eventClass = ticket.eventClass;
  const event = eventClass.event;
  const user = ticket.user;

  const doc = new PDFDocument({
    size: [595, 419],
    margin: 0,
    bufferPages: true,
  });
  doc.registerFont('Display', FONT_DISPLAY);
  doc.registerFont('Mono', FONT_MONO);

  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  const W = doc.page.width;
  const H = doc.page.height;

  // Page background (warm cream like the frontend)
  doc.rect(0, 0, W, H).fill(C.bg);

  // ===== TICKET PASS CARD =====
  const cardX = 22;
  const cardY = 26;
  const cardW = W - 44;
  const cardH = H - 52;
  const isActive = ticket.status === 'ACTIVE';
  const cardBorder = isActive ? '#e0b59a' : C.border;

  doc.roundedRect(cardX, cardY, cardW, cardH, 4).fill(C.white).lineWidth(1).strokeColor(cardBorder).stroke();

  // ---- Column geometry ----
  // left info | QR | perforation | right panel
  const padX = 18;
  const leftX = cardX + padX;
  const perfX = cardX + cardW - 214;
  const rightX = perfX + 16;
  const rightW = cardX + cardW - rightX - padX;
  const leftW = perfX - leftX - 84;

  // QR block sits immediately left of the perforation
  const qrSize = 96;
  const qrX = perfX - qrSize - 14;
  const qrY = cardY + 34;

  // ---- Left column: event info ----
  let y = cardY + 20;
  doc.font('Display').fontSize(14).fillColor(C.ink);
  doc.text(event.title, leftX, y, { width: leftW });
  y = doc.y + 4;

  doc.font('Mono').fontSize(8.5).fillColor(C.accent);
  doc.text(eventClass.name, leftX, y, { width: leftW, lineBreak: false });
  y += 14;

  doc.font('Mono').fontSize(8).fillColor(C.inkMuted);
  if (event.venue) {
    doc.text(`@ ${event.venue}`, leftX, y, { width: leftW });
    y = doc.y + 2;
  }
  doc.text(formatDateTime(event.eventDate), leftX, y, { width: leftW, lineBreak: false });
  y += 16;

  // Divider
  doc.moveTo(leftX, y).lineTo(leftX + leftW, y).lineWidth(0.75).strokeColor(C.border).stroke();
  y += 12;

  // Detail rows (label uppercase + value) — mimic .ticket-pass-details
  const drawDetail = (label, value, dx, dy) => {
    doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
    doc.text(label.toUpperCase(), dx, dy, { lineBreak: false });
    doc.font('Mono').fontSize(9).fillColor(C.inkSoft);
    doc.text(value, dx, dy + 10, { lineBreak: false });
  };

  const colGap = 96;
  drawDetail('Purchased', formatDateShort(ticket.createdAt), leftX, y);
  drawDetail('Price', formatRupiah(ticket.total), leftX + colGap, y);
  y += 30;

  // Benefits (if any)
  const benefits = benefitsText(eventClass.benefits);
  if (benefits) {
    doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
    doc.text('BENEFITS', leftX, y, { lineBreak: false });
    doc.font('Mono').fontSize(8).fillColor(C.inkSoft);
    doc.text(benefits, leftX, y + 10, { width: leftW, lineBreak: true, height: 26, ellipsis: true });
    y = doc.y + 6;
  }

  // Purchaser
  const pLabelY = Math.max(y + 4, cardY + cardH - 44);
  doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
  doc.text('PURCHASED BY', leftX, pLabelY, { lineBreak: false });
  doc.font('Mono').fontSize(8.5).fillColor(C.inkSoft);
  doc.text(`${user.name} · ${user.email}`, leftX, pLabelY + 10, { width: leftW, lineBreak: false, ellipsis: true });

  // ---- QR block ----
  const qrImg = await qrPngBuffer(ticket.code, qrSize * 2);
  doc
    .rect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12)
    .fill(C.white)
    .lineWidth(0.75)
    .strokeColor(C.border)
    .stroke();
  doc.image(qrImg, qrX, qrY, { width: qrSize, height: qrSize });

  doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
  doc.text('SCAN AT ENTRY', qrX - 6, qrY + qrSize + 12, { width: qrSize + 12, align: 'center', lineBreak: false });

  // ---- Perforation with notches ----
  drawPerforation(doc, perfX, cardY, cardY + cardH, C.bg);

  // ---- Right panel (slight accent tint like .ticket-pass-right) ----
  doc.save();
  doc.roundedRect(cardX + cardW - 214 + 8, cardY + 1, 206, cardH - 2, 3).fill('#fffaf7');
  doc.restore();

  // Ticket code
  let ry = cardY + 22;
  doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
  doc.text('TICKET CODE', rightX, ry, { lineBreak: false });
  ry += 10;

  const codeBoxW = rightW;
  doc.roundedRect(rightX, ry, codeBoxW, 30, 2).fill(C.bg).lineWidth(0.75).strokeColor(C.border).stroke();
  doc.font('Mono').fontSize(15).fillColor(C.ink);
  doc.text(ticket.code, rightX + 10, ry + 8, { width: codeBoxW - 20, align: 'center', lineBreak: false, characterSpacing: 1.2 });
  ry += 42;

  // Status badge
  drawStatusBadge(doc, ticket.status, rightX, ry);
  ry += 28;

  // Payment info
  doc.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(0.75).strokeColor(C.border).stroke();
  ry += 10;
  doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
  doc.text('PAYMENT', rightX, ry, { lineBreak: false });
  ry += 12;

  if (payment) {
    const pStyle = STATUS_BADGE[payment.status === 'PAID' ? 'ACTIVE' : payment.status] || STATUS_BADGE.PENDING;
    doc.font('Mono').fontSize(8).fillColor(C.inkSoft);
    doc.text(`Ref ${payment.orderRef || '-'}`, rightX, ry, { width: rightW, lineBreak: true, height: 22, ellipsis: true });
    ry = doc.y + 2;
    doc.font('Mono').fontSize(8).fillColor(C.inkSoft);
    doc.text(`Midtrans · ${PAYMENT_LABEL[payment.status] || payment.status}`, rightX, ry, { width: rightW, lineBreak: false });
    ry += 13;
    if (payment.paidAt) {
      doc.font('Mono').fontSize(8).fillColor(C.inkSoft);
      doc.text(`Paid ${formatDateTime(payment.paidAt)}`, rightX, ry, { width: rightW, lineBreak: false });
      ry += 13;
    }
    if (payment.status === 'PENDING') {
      doc.font('Mono').fontSize(7).fillColor(C.accent);
      doc.text('Complete payment on the Payment page.', rightX, ry, { width: rightW, lineBreak: true, height: 20 });
    }
  } else {
    doc.font('Mono').fontSize(8).fillColor(C.inkMuted);
    doc.text('No payment recorded for this ticket.', rightX, ry, { width: rightW, lineBreak: true, height: 20 });
  }

  // Footer line inside the left column (keeps clear of the perforation)
  doc.font('Mono').fontSize(6.5).fillColor(C.inkFaint);
  doc.text('Present this ticket at the gate · one code per entry', leftX, cardY + cardH - 14, {
    width: leftW,
    lineBreak: false,
  });

  doc.end();
  return done;
}

module.exports = { buildTicketPdf };
