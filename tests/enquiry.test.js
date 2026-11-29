const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { afterEach, beforeEach, test } = require('node:test');
const enquiry = require('../api/enquiry.js');

const origin = 'https://ironbridge.example';
const submission = {
  intent: 'source',
  machine: '20-tonne excavator',
  listing: 'https://example.com/listing',
  machineLocation: 'Rotterdam',
  destination: 'Bangkok',
  budget: '50000',
  currency: 'USD',
  timeframe: '3 months',
  name: 'Test Buyer',
  company: 'Test Company',
  email: 'buyer@example.com',
  phone: '+66 12 345 6789',
  website: '',
  requestId: randomUUID(),
};

const config = {
  ENQUIRY_FROM: 'enquiries@send.example.com',
  RESEND_API_KEY: 'mock-api-key',
  ENQUIRY_TEST_TOKEN: 'mock-private-token',
  ENQUIRY_DELIVERY: 'live',
};
const originalEnv = Object.fromEntries(Object.keys(config).map((key) => [key, process.env[key]]));

beforeEach(() => Object.assign(process.env, config));
afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function request(body, options = {}) {
  const headers = {
    host: new URL(origin).host,
    origin,
    'content-type': 'application/json',
    ...options.headers,
  };
  const result = {};
  await enquiry({ method: options.method ?? 'POST', headers, body }, {
    setHeader() {},
    status(code) { result.status = code; return this; },
    json(payload) { result.payload = payload; },
  });
  return result;
}

test('keeps public submissions in review mode when disabled, testing or missing credentials', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch');
  for (const mode of ['', 'test', 'live']) {
    process.env.ENQUIRY_DELIVERY = mode;
    if (mode === 'live') delete process.env.RESEND_API_KEY;
    assert.deepEqual(await request(null, { method: 'GET' }), { status: 200, payload: { live: false } });
    assert.equal((await request(submission)).status, 503);
  }
  assert.equal(provider.mock.callCount(), 0);
});

test('delivers sourcing enquiry with all details, Reply-To and a stable idempotency key', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch', () => Response.json({ id: 'mock-id' }));
  assert.deepEqual(await request(null, { method: 'GET' }), { status: 200, payload: { live: true } });
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await request(submission), { status: 200, payload: { accepted: true } });
  }
  const [first, retry] = provider.mock.calls;
  const [url, { headers, body }] = first.arguments;
  assert.deepEqual(retry.arguments[1].headers, headers);
  assert.equal(retry.arguments[1].body, body);
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(headers['Idempotency-Key'], `ironbridge-enquiry-live/${submission.requestId}`);
  const mail = JSON.parse(body);
  assert.deepEqual(mail.to, ['info@ironbridgemachinery.com']);
  assert.equal(mail.from, 'Iron Bridge Machinery <enquiries@send.example.com>');
  assert.equal(mail.reply_to, submission.email);
  assert.match(mail.subject, /Find a machine/);
  for (const [key, value] of Object.entries(submission)) {
    if (!['intent', 'requestId', 'website'].includes(key)) assert.ok(mail.text.includes(value), key);
  }
});

test('delivers a private inspection test with a listing and phone only', async (t) => {
  process.env.ENQUIRY_DELIVERY = 'test';
  const provider = t.mock.method(globalThis, 'fetch', () => Response.json({ id: 'mock-id' }));
  const inspection = { ...submission, intent: 'inspection', machine: '', email: '' };
  const result = await request(inspection, {
    headers: { authorization: 'Bearer mock-private-token', origin: undefined },
  });
  assert.deepEqual(result, { status: 200, payload: { accepted: true } });
  const [, { headers, body }] = provider.mock.calls[0].arguments;
  const mail = JSON.parse(body);
  assert.equal(headers['Idempotency-Key'], `ironbridge-enquiry-test/${submission.requestId}`);
  assert.equal(mail.subject, '[TEST] Iron Bridge enquiry: Inspect a listing');
  assert.ok(mail.text.includes(submission.listing));
  assert.ok(mail.text.includes(submission.phone));
  assert.equal(Object.hasOwn(mail, 'reply_to'), false);
});

test('rejects invalid fields, honeypot submissions and cross-origin requests', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch');
  const invalidDetails = [
    { intent: 'unknown' },
    { machine: '' },
    { intent: 'inspection', machine: '', listing: '' },
    { listing: 'ftp://example.com/listing' },
    { email: '', phone: '' },
    { email: 'buyer@example.com\r\nBcc: other@example.com' },
    { destination: '   ' },
    { name: 'x'.repeat(121) },
    { website: 'https://example.com' },
    { requestId: 'missing UUID' },
  ];
  for (const invalid of invalidDetails) {
    assert.equal((await request({ ...submission, ...invalid })).status, 400, JSON.stringify(invalid));
  }
  assert.equal((await request(submission, { headers: { origin: 'https://other.example' } })).status, 403);
  assert.equal(provider.mock.callCount(), 0);
});

test('reports failure for a provider rejection, malformed acceptance or network error', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch', () => { throw new Error('Network failure'); });
  provider.mock.mockImplementationOnce(() => Response.json({ message: 'Rejected' }, { status: 403 }));
  provider.mock.mockImplementationOnce(() => Response.json({}));
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(await request(submission), { status: 502, payload: { error: 'delivery_failed' } });
  }
});
