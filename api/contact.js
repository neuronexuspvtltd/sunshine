/**
 * Vercel Serverless Function: POST /api/contact
 * Validates customer enquiry submissions and sends email via Resend API
 * when RESEND_API_KEY and CONTACT_RECIPIENT_EMAIL are configured in Vercel.
 */

const ALLOWED_SERVICES = new Set([
  'Aluminium Windows',
  'Stainless Steel Railing',
  'Kitchen Trolley',
  'Powder Coating',
  'French Door',
  'Other',
]);

function clean(value, maxLen) {
  return String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

// Lightweight per-IP rate limiting (per warm serverless instance)
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const rateBuckets = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const history = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (history.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, history);
    return true;
  }
  history.push(now);
  rateBuckets.set(ip, history);
  return false;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=UTF-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const clientIp = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      success: false,
      message: 'Too many enquiries sent. Please try again in 15 minutes or call +91 9158284048 directly.',
    });
  }

  let payload = req.body;
  if (typeof payload === 'string') {
    if (payload.length > 10240) {
      return res.status(413).json({ success: false, message: 'Request payload is too large.' });
    }
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid request payload.' });
    }
  }
  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ success: false, message: 'Invalid request payload.' });
  }

  // Honeypot spam protection
  if (String(payload.website_url || '').trim() !== '') {
    return res.status(400).json({ success: false, message: 'Invalid submission detected.' });
  }

  const fullName = clean(payload.full_name, 100);
  const phone = clean(payload.phone, 20);
  const service = clean(payload.service, 60);
  const location = clean(payload.location, 100);
  const message = String(payload.message || '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, 1500);

  if (fullName.length < 2) {
    return res.status(422).json({ success: false, message: 'Please enter your full name.' });
  }

  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 13) {
    return res.status(422).json({ success: false, message: 'Please enter a valid 10-digit phone number.' });
  }

  if (!ALLOWED_SERVICES.has(service)) {
    return res.status(422).json({ success: false, message: 'Please select a valid service.' });
  }

  if (location.length < 2) {
    return res.status(422).json({
      success: false,
      message: 'Please enter your city or state (e.g., Maharashtra, Karnataka, Goa).',
    });
  }

  if (message.length < 10) {
    return res.status(422).json({
      success: false,
      message: 'Please enter a brief description of your requirement (at least 10 characters).',
    });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const recipient = process.env.CONTACT_RECIPIENT_EMAIL;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || 'Sunshine Website <onboarding@resend.dev>';

  if (!apiKey || !recipient) {
    return res.status(503).json({
      success: false,
      message:
        'Online email delivery is not configured yet. Please call +91 9158284048 or message us directly on WhatsApp.',
    });
  }

  const textBody = [
    'New Customer Enquiry — Sunshine Aluminium And Steel',
    '--------------------------------------------------',
    `Full Name : ${fullName}`,
    `Phone     : ${phone}`,
    `Service   : ${service}`,
    `Location  : ${location}`,
    '',
    'Message:',
    message,
    '',
    '--------------------------------------------------',
    `Submitted : ${new Date().toISOString()}`,
  ].join('\n');

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipient],
        subject: `[Sunshine Aluminium And Steel] New Enquiry: ${service} - ${location}`,
        text: textBody,
      }),
    });

    if (!emailRes.ok) {
      return res.status(502).json({
        success: false,
        message: 'Unable to deliver your enquiry right now. Please call +91 9158284048 or contact us on WhatsApp.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Thank you! Your enquiry has been submitted. Our team will contact you shortly.',
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Unable to send your enquiry right now. Please call +91 9158284048 or message us on WhatsApp.',
    });
  }
};
