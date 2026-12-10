import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler } from '../api/realtime-session.js';
const db = { auth: { getUser: async token => token === 'valid-user-token' ? { data: { user: { id: 'user-id' } }, error: null } : { data: {}, error: true } }, rpc: async () => ({ data: true, error: null }) };
const handler = makeHandler(() => db);

const oldFetch = globalThis.fetch;
const original = { ...process.env };
afterEach(() => { globalThis.fetch = oldFetch; process.env = { ...original }; });
const validCode = 'private-preview-code-with-at-least-32-bytes';
const request = (overrides = {}) => ({
  method: 'POST', headers: { host: 'sahara.test', origin: 'https://sahara.test', 'x-voice-access-code': validCode, authorization: 'Bearer valid-user-token' },
  body: { sdp: 'v=0\r\nexample', language: 'ur' }, ...overrides,
});
const response = () => ({
  headers: {}, statusCode: 0, body: null,
  setHeader(name, value) { this.headers[name] = value; },
  status(code) { this.statusCode = code; return this; },
  json(value) { this.body = value; return this; },
  send(value) { this.body = value; return this; },
});
const configure = () => { process.env.OPENAI_API_KEY = 'server-key-for-test'; process.env.VOICE_ACCESS_CODE = validCode; process.env.ASSISTANT_DAILY_USER_LIMIT = '5'; process.env.ASSISTANT_DAILY_GLOBAL_LIMIT = '50'; };

test('fails closed without both server secrets and rejects wrong code and origin', async () => {
  delete process.env.OPENAI_API_KEY; delete process.env.VOICE_ACCESS_CODE;
  let res = response(); await handler(request(), res); assert.equal(res.statusCode, 503);
  configure();
  res = response(); await handler(request({ headers: { host: 'sahara.test', origin: 'https://sahara.test', 'x-voice-access-code': 'wrong' } }), res); assert.equal(res.statusCode, 403);
  res = response(); await handler(request({ headers: { host: 'sahara.test', origin: 'https://attacker.test', 'x-voice-access-code': validCode } }), res); assert.equal(res.statusCode, 403);
  res = response(); await handler(request({ method: 'GET' }), res); assert.equal(res.statusCode, 405);
});

test('validates the SDP and language before contacting the provider', async () => {
  configure(); let called = false; globalThis.fetch = async () => { called = true; };
  for (const body of [{ sdp: 'not sdp', language: 'en' }, { sdp: 'v=0', language: 'other' }, { sdp: 'v=0' + 'x'.repeat(65536), language: 'en' }]) {
    const res = response(); await handler(request({ body }), res); assert.equal(res.statusCode, 400);
  }
  assert.equal(called, false);
});

test('creates a provider session server-side and never returns the API key', async () => {
  configure();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/realtime/calls');
    assert.equal(options.headers.Authorization, 'Bearer server-key-for-test');
    assert.equal(options.body.get('sdp'), 'v=0\r\nexample');
    const session = JSON.parse(options.body.get('session'));
    assert.equal(session.type, 'realtime');
    assert.equal(session.audio.input.transcription.model, 'gpt-transcribe');
    assert.equal(session.audio.input.turn_detection.interrupt_response, true);
    assert.match(session.instructions, /Urdu/);
    assert.match(session.instructions, /no access to verified official records/i);
    assert.match(session.instructions, /owner-provided research records/i);
    assert.doesNotMatch(session.instructions, /records are unverified demonstration data/i);
    return new Response('v=0\r\nanswer', { status: 200 });
  };
  const res = response(); await handler(request(), res);
  assert.equal(res.statusCode, 200); assert.equal(res.body, 'v=0\r\nanswer');
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.headers['Content-Type'], 'application/sdp');
  assert.doesNotMatch(JSON.stringify(res.body), /server-key-for-test/);
});

test('does not expose provider errors or secrets', async () => {
  configure(); globalThis.fetch = async () => new Response('sensitive upstream text', { status: 401 });
  const res = response(); await handler(request(), res);
  assert.equal(res.statusCode, 502); assert.deepEqual(res.body, { error: 'provider_unavailable' });
});


test('requires real authentication and shared usage reservation before the provider', async () => {
  configure(); let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('v=0', { status: 200 }); };
  let res = response(); await handler(request({ headers: { host: 'sahara.test', origin: 'https://sahara.test', 'x-voice-access-code': validCode } }), res);
  assert.equal(res.statusCode, 401); assert.equal(calls, 0);
  const deniedDb = { ...db, rpc: async () => ({ data: false, error: null }) };
  res = response(); await makeHandler(() => deniedDb)(request(), res); assert.equal(res.statusCode, 429); assert.equal(calls, 0);
  const errorDb = { ...db, rpc: async () => ({ data: null, error: { message: 'unavailable' } }) };
  res = response(); await makeHandler(() => errorDb)(request(), res); assert.equal(res.statusCode, 503); assert.equal(calls, 0);
});
