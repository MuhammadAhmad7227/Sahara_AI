import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler as publicHandler } from '../api/research-services.js';
import { makeHandler as reviewHandler } from '../api/research-review.js';

const response = () => ({ headers: {}, setHeader(k,v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(x) { this.body = x; return this; } });
const req = (method, extra = {}) => ({ method, query: {}, headers: { host: 'test.example', origin: 'https://test.example', authorization: 'Bearer user-token' }, ...extra });
function fakeDb({ reviewer = true, rpcError = null } = {}) {
  const calls = [];
  const db = { calls, auth: { async getUser(token) { calls.push(['auth', token]); return { data: { user: { id: 'user-id' } }, error: null }; } },
    from(table) {
      calls.push(['from', table]);
      const q = {
        select(...args) { calls.push(['select', ...args]); return q; },
        eq(...args) { calls.push(['eq', ...args]); return q; },
        or(...args) { calls.push(['or', ...args]); return q; },
        ilike(...args) { calls.push(['ilike', ...args]); return q; },
        order() { return q; },
        range() { return Promise.resolve({ data: [{service_id: 'SRV-1', source: { service_name: 'Test' }, candidate_links: {}, reviewed_at: 'date' }], error: null, count: 1 }); },
        maybeSingle() { return Promise.resolve({ data: reviewer ? { user_id: 'user-id' } : null, error: null }); },
      }; return q;
    },
    async rpc(name, params) { calls.push(['rpc', name, params]); return { data: {service_id: params.p_id}, error: rpcError }; },
  }; return db;
}

test('public API requires configuration and queries only published records', async () => {
  let res = response(); await publicHandler(() => null)(req('GET'), res); assert.equal(res.code, 503);
  const db = fakeDb(); res = response(); await publicHandler(() => db)(req('GET'), res);
  assert.equal(res.code, 200); assert.ok(db.calls.some((x) => x[0] === 'eq' && x[1] === 'publication_status' && x[2] === 'published'));
  assert.equal(res.body.services[0].id, 'SRV-1');
});

test('review API rejects unauthenticated, ungranted and cross-origin users', async () => {
  const db = fakeDb({ reviewer: false }); let res = response();
  await reviewHandler(() => db)(req('GET'), res); assert.equal(res.code, 403);
  res = response(); await reviewHandler(() => db)(req('POST', {headers: {host:'test.example', origin:'https://other.example'}}), res); assert.equal(res.code, 403);
  assert.equal(db.calls.some((x) => x[0] === 'rpc'), false);
});

test('review API sends validated authenticated identity and reports stale version', async () => {
  const db = fakeDb({rpcError: {message: 'version_conflict'}}); const res = response();
  await reviewHandler(() => db)(req('POST', {body: {id:'SRV-1', version:1, status:'published', note:'Reviewed official source'}}), res);
  assert.equal(res.code, 409);
  assert.equal(db.calls.find((x) => x[0] === 'rpc')[2].p_reviewer, 'user-id');
});


test('public search applies bounded safe filters without widening publication access', async () => {
  const db = fakeDb(); let r = response();
  await publicHandler(() => db)(req('GET', { query: { q: 'birth certificate', department: 'Local Government', category: 'Civil', jurisdiction: 'Punjab' } }), r);
  assert.equal(r.code, 200);
  assert.ok(db.calls.some(c => c[0] === 'eq' && c[1] === 'publication_status' && c[2] === 'published'));
  assert.equal(db.calls.filter(c => c[0] === 'or').length, 2);
  assert.ok(db.calls.some(c => c[0] === 'ilike' && c[1] === 'source->>jurisdiction' && c[2] === '%Punjab%'));
  r = response(); await publicHandler(() => db)(req('GET', { query: { q: 'x'.repeat(101) } }), r); assert.equal(r.code, 400);
  r = response(); await publicHandler(() => db)(req('GET', { query: { q: '%,()' } }), r); assert.equal(r.code, 400);
  r = response(); await publicHandler(() => db)(req('GET', { query: { q: 'one two three four five six seven' } }), r); assert.equal(r.code, 400);
  const unicodeDb = fakeDb(); r = response(); await publicHandler(() => unicodeDb)(req('GET', { query: { q: 'پیدائش، سرٹیفکیٹ' } }), r);
  assert.equal(r.code, 200); assert.equal(unicodeDb.calls.filter(c => c[0] === 'or').length, 2);
  assert.ok(unicodeDb.calls.some(c => c[0] === 'or' && c[1].includes('%پیدائش%')));
});


test('exact service lookup remains restricted to published records', async () => {
  const db = fakeDb(); let r = response();
  await publicHandler(() => db)(req('GET', { query: { id: 'SRV-123' } }), r);
  assert.equal(r.code, 200);
  assert.ok(db.calls.some(c => c[0] === 'eq' && c[1] === 'service_id' && c[2] === 'SRV-123'));
  assert.ok(db.calls.some(c => c[0] === 'eq' && c[1] === 'publication_status' && c[2] === 'published'));
  r = response(); await publicHandler(() => db)(req('GET', { query: { id: 'bad,id' } }), r);
  assert.equal(r.code, 400);
});
