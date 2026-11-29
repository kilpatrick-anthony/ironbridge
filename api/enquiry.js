const { timingSafeEqual } = require('node:crypto');

const recipient = 'info@ironbridgemachinery.com';
const maxBodyBytes = 16 * 1024;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i;
const requestIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const enquiryTypes = {
  source: 'Find a machine',
  inspection: 'Inspect a listing',
};
const fields = {
  name: { label: 'Name', limit: 120, required: true },
  company: { label: 'Company', limit: 120, required: true },
  email: { label: 'Email', limit: 254 },
  phone: { label: 'Phone', limit: 60 },
  machine: { label: 'Machine type or model', limit: 160 },
  listing: { label: 'Listing link', limit: 2048 },
  machineLocation: { label: 'Current machine location', limit: 160 },
  budget: { label: 'Budget', limit: 100, required: true },
  currency: { label: 'Currency', limit: 40, required: true },
  timeframe: { label: 'Timeframe', limit: 100, required: true },
  destination: { label: 'Delivery destination', limit: 160, required: true },
};

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (typeof body.intent !== 'string' || !Object.hasOwn(enquiryTypes, body.intent)) return null;
  if (body.website !== '' || typeof body.requestId !== 'string' || !requestIdPattern.test(body.requestId)) return null;

  const details = {};
  for (const [name, { limit, required }] of Object.entries(fields)) {
    const value = body[name] ?? '';
    if (typeof value !== 'string' || value.length > limit || /[\u0000-\u001f\u007f]/.test(value)) return null;
    details[name] = value.trim();
    if (required && !details[name]) return null;
  }

  const { email, phone, machine, listing } = details;
  if ((!email && !phone) || (email && !emailPattern.test(email))) return null;
  if (body.intent === 'source' ? !machine : !machine && !listing) return null;
  if (listing && (!/^https?:\/\//i.test(listing) || !URL.canParse(listing))) return null;

  return { type: enquiryTypes[body.intent], details, requestId: body.requestId };
}

function isSameOrigin({ origin, host }) {
  if (!origin || !host || !URL.canParse(origin)) return false;
  const url = new URL(origin);
  return ['https:', 'http:'].includes(url.protocol) && url.host === host;
}

function isPrivateTest(authorization, token) {
  if (!token || typeof authorization !== 'string') return false;
  const provided = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${token}`);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

module.exports = async function enquiry(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const {
    ENQUIRY_DELIVERY: mode,
    ENQUIRY_FROM: sender,
    ENQUIRY_TEST_TOKEN: testToken,
    RESEND_API_KEY: apiKey,
  } = process.env;
  const configured = apiKey && sender && emailPattern.test(sender);
  const live = mode === 'live' && Boolean(configured);

  if (request.method === 'GET') return response.status(200).json({ live });
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return response.status(405).json({ error: 'method_not_allowed' });
  }

  const test = mode === 'test' && isPrivateTest(request.headers.authorization, testToken);
  if (!configured || (!live && !test)) return response.status(503).json({ error: 'delivery_unavailable' });
  if (!test && !isSameOrigin(request.headers)) return response.status(403).json({ error: 'invalid_origin' });
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
    return response.status(415).json({ error: 'invalid_content_type' });
  }
  if (Number(request.headers['content-length']) > maxBodyBytes) {
    return response.status(413).json({ error: 'payload_too_large' });
  }

  let submission;
  try {
    const body = request.body;
    if (body && Buffer.byteLength(JSON.stringify(body)) > maxBodyBytes) {
      return response.status(413).json({ error: 'payload_too_large' });
    }
    submission = validate(body);
  } catch {
    return response.status(400).json({ error: 'invalid_enquiry' });
  }
  if (!submission) return response.status(400).json({ error: 'invalid_enquiry' });

  const { type, details, requestId } = submission;
  const subject = `${test ? '[TEST] ' : ''}Iron Bridge enquiry: ${type}`;
  const text = [
    `Enquiry type: ${type}`,
    ...Object.entries(fields).map(([name, { label }]) => `${label}: ${details[name] || 'Not provided'}`),
  ].join('\n');

  try {
    const delivery = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `ironbridge-enquiry-${test ? 'test' : 'live'}/${requestId.toLowerCase()}`,
      },
      body: JSON.stringify({
        from: `Iron Bridge Machinery <${sender}>`,
        to: [recipient],
        subject,
        text,
        ...(details.email ? { reply_to: details.email } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (delivery.ok) {
      const { id } = await delivery.json();
      if (typeof id === 'string' && id) return response.status(200).json({ accepted: true });
    }
  } catch {
    // The browser can retry the same submission with its original idempotency key.
  }

  return response.status(502).json({ error: 'delivery_failed' });
};
