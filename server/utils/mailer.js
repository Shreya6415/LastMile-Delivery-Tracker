const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('[mailer] EMAIL_USER / EMAIL_PASS not set - emails will be logged, not sent.');
    return null;
  }

  transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  return transporter;
}

function statusEmailTemplate({ customerName, orderId, status, note, rescheduleDate }) {
  const rescheduleLine = rescheduleDate
    ? `<p>Your delivery has been automatically rescheduled for <strong>${new Date(
        rescheduleDate
      ).toDateString()}</strong> and a new agent has been assigned.</p>`
    : '';

  return `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
    <div style="background:#1f2937;color:#fff;padding:16px 24px;">
      <h2 style="margin:0;font-size:18px;">Last-Mile Delivery Tracker</h2>
    </div>
    <div style="padding:24px;color:#111827;">
      <p>Hi ${customerName || 'there'},</p>
      <p>Your order <strong>#${orderId}</strong> status has been updated to:</p>
      <p style="font-size:20px;font-weight:bold;color:#2563eb;">${status}</p>
      ${note ? `<p style="color:#4b5563;">${note}</p>` : ''}
      ${rescheduleLine}
      <p style="margin-top:24px;font-size:12px;color:#9ca3af;">This is an automated notification. Please do not reply to this email.</p>
    </div>
  </div>`;
}

async function sendStatusEmail(toEmail, payload) {
  const html = statusEmailTemplate(payload);
  const subject = `Order #${payload.orderId} - Status: ${payload.status}`;

  const t = getTransporter();
  if (!t) {
    console.log(`[mailer:dry-run] To: ${toEmail} | Subject: ${subject}`);
    return { simulated: true };
  }

  try {
    const info = await t.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: toEmail,
      subject,
      html
    });
    return info;
  } catch (err) {
    // Email failures must never crash the order-update flow.
    console.error('[mailer] Failed to send status email:', err.message);
    return { error: err.message };
  }
}

module.exports = { sendStatusEmail };
