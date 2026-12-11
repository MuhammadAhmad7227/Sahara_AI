import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler } from '../api/assistant.js';
const original = { ...process.env };
afterEach(() => { process.env = { ...original }; });
const setup = () => { process.env.OPENAI_API_KEY = 'test-secret'; delete process.env.ASSISTANT_DAILY_USER_LIMIT; delete process.env.ASSISTANT_DAILY_GLOBAL_LIMIT; };
const req = (change = {}) => ({ method: 'POST', headers: { host: 'sahara.test', origin: 'https://sahara.test', authorization: 'Bearer valid' }, body: { question: 'What services exist?', language: 'en', history: [] }, ...change });
const res = () => ({ headers: {}, chunks: [], setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(v) { this.body = v; return this; }, write(v) { this.chunks.push(v); }, end() { this.ended = true; return this; } });
function db({ user = true, allowed = true, quotaError = false } = {}) {
  const calls = [];
  const backend = { calls, auth: { getUser: async () => ({ data: { user: user ? { id: 'u1' } : null }, error: null }) }, rpc: async (...args) => { calls.push(args); return { data: allowed, error: quotaError ? {} : null }; }, from: (name) => {
    calls.push(['from', name]); const q = { select() { return q; }, eq(...v) { calls.push(['eq', ...v]); return q; }, or(v) { calls.push(['or', v]); return q; }, order() { return q; }, limit: async () => ({ data: [{ service_id: 'SRV-1', source: { service_name: 'Real service birth' } }], count: 1, error: null }) }; return q;
  } }; return backend;
}
test('fails closed for missing configuration, cross-origin, and unauthenticated requests', async () => {
  delete process.env.OPENAI_API_KEY; let r = res(); await makeHandler(() => db())(req(), r); assert.equal(r.code, 503);
  setup(); r = res(); await makeHandler(() => db())(req({headers:{host:'sahara.test',origin:'https://evil.test',authorization:'Bearer valid'}}), r); assert.equal(r.code, 403);
  r = res(); await makeHandler(() => db({user:false}))(req(), r); assert.equal(r.code, 401);
});
test('rejects invalid input and reserves a rate window', async () => {
  setup(); let called = false; const fetcher = async () => { called = true; return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Hello',annotations:[]}]}]}); };
  let r = res(); await makeHandler(() => db(), fetcher)(req({body:{question:'x'.repeat(801),language:'en',history:[]}}), r); assert.equal(r.code, 400); assert.equal(called, false);
  const backend = db(); r = res(); await makeHandler(() => backend, fetcher)(req(), r);
  assert.equal(r.code, 200); assert.equal(called, true); assert.ok(backend.calls.some(c => c[0] === 'claim_assistant_rate_window'));
});
test('uses only published research, carries conversation, and returns safe web citations without secrets', async () => {
  setup(); const backend = db(); let requests = 0;
  const fetcher = async (_url, opts) => {
    assert.equal(opts.headers.Authorization, 'Bearer test-secret'); const body = JSON.parse(opts.body); requests++;
    assert.equal(body.store, false); assert.ok(body.tools.some(t => t.type === 'web_search'));
    if (requests === 1) { assert.equal(body.input[0].content, 'Earlier question'); return Response.json({ output: [{ type:'function_call', name:'search_published_services', call_id:'call1', arguments:JSON.stringify({query:'birth'}) }] }); }
    assert.match(JSON.stringify(body.input), /Real service/);
    return Response.json({ status:'completed', output: [{ type:'web_search_call', status:'completed', action:{type:'search'} }, { type:'message', content:[{type:'output_text',text:'Here is the answer.',annotations:[{type:'url_citation',url:'https://example.org/news',title:'News',start_index:0,end_index:4},{type:'url_citation',url:'javascript:alert(1)',title:'Bad',start_index:0,end_index:4}]}] }] });
  };
  const r = res(); const request = req(); request.body.history = [{role:'user',text:'Earlier question'}];
  await makeHandler(() => backend, fetcher)(request, r);
  assert.equal(r.code, 200); assert.equal(r.body.webSearched, true); assert.equal(r.body.recordsRetrieved, 1);
  assert.deepEqual(r.body.citations, [{url:'https://example.org/news',title:'News',start:0,end:4}]);
  assert.ok(backend.calls.some(c => c[0] === 'eq' && c[1] === 'publication_status' && c[2] === 'published'));
  assert.doesNotMatch(JSON.stringify(r.body), /test-secret/);
});
test('does not leak provider errors and never claims search without provider evidence', async () => {
  setup(); let r = res(); await makeHandler(() => db(), async () => new Response('secret upstream details', {status:500}))(req(), r);
  assert.equal(r.code, 502); assert.doesNotMatch(JSON.stringify(r.body), /secret upstream/);
  r = res(); await makeHandler(() => db(), async () => Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Hello',annotations:[]}]}]}))(req(), r);
  assert.equal(r.body.webSearched, false);
});

test('streams text and final citations, and signals errors after an interrupted stream', async () => {
  setup();
  const streamFor = frames => new Response(frames.map(x => `data: ${JSON.stringify(x)}\n\n`).join(''), {status:200});
  const final = { status:'completed', output:[{type:'message',content:[{type:'output_text',text:'Hello world',annotations:[]}]}] };
  const fetcher = async (_url, opts) => { assert.equal(JSON.parse(opts.body).stream, true); return streamFor([{type:'response.output_text.delta',delta:'Hello '},{type:'response.output_text.delta',delta:'world'},{type:'response.completed',response:final}]); };
  let r = res(); const request = req(); request.body.stream = true;
  await makeHandler(() => db(), fetcher)(request, r);
  const events = r.chunks.map(c => JSON.parse(c));
  assert.deepEqual(events.map(e => e.type), ['delta','delta','done']); assert.equal(events[2].answer, 'Hello world'); assert.equal(r.ended, true);
  r = res(); await makeHandler(() => db(), async () => streamFor([{type:'response.output_text.delta',delta:'partial'}]))(request, r);
  assert.deepEqual(r.chunks.map(c => JSON.parse(c).type), ['delta','error']);
});
test('resets intermediate text when research lookup is requested and streams the final round', async () => {
  setup(); let n = 0;
  const sse = frames => new Response(frames.map(x => `data: ${JSON.stringify(x)}\n\n`).join(''), {status:200});
  const fetcher = async () => {
    n++;
    if (n === 1) return sse([{type:'response.output_text.delta',delta:'Looking up'}, {type:'response.completed',response:{status:'completed',output:[{type:'function_call',name:'search_published_services',call_id:'c1',arguments:'{"query":"birth"}'}]}}]);
    return sse([{type:'response.output_text.delta',delta:'Final answer'}, {type:'response.completed',response:{status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Final answer',annotations:[]}]}]}}]);
  };
  const r = res(); const request = req(); request.body.stream = true;
  await makeHandler(() => db(), fetcher)(request, r);
  const events = r.chunks.map(c => JSON.parse(c));
  assert.deepEqual(events.map(e => e.type), ['delta','reset','delta','done']);
  assert.equal(events[3].recordsRetrieved, 1);
});


test('reports provider rate limiting distinctly', async () => {
  setup(); const r = res(); await makeHandler(() => db(), async () => new Response('', { status: 429 }))(req(), r);
  assert.equal(r.code, 429); assert.equal(r.body.error, 'provider_limit_unknown');
});


test('classifies provider billing and rate errors without exposing provider details', async () => {
  setup();
  for (const [code, expected] of [['insufficient_quota','provider_billing'], ['rate_limit_exceeded','provider_rate_limit']]) {
    const r = res(); await makeHandler(() => db(), async () => Response.json({ error: { code, message: 'private detail' } }, {status:429}))(req(), r);
    assert.equal(r.code, 429); assert.equal(r.body.error, expected); assert.doesNotMatch(JSON.stringify(r.body), /private detail/);
  }
});

test('rate limits before provider calls and fails closed when rate storage fails', async () => {
  setup(); let calls = 0; const fetcher = async () => { calls++; return Response.json({}); };
  let r = res(); await makeHandler(() => db({allowed:false}), fetcher)(req(), r);
  assert.equal(r.code, 429); assert.equal(r.body.error, 'app_rate_limit'); assert.equal(r.headers['Retry-After'], '60');
  r = res(); await makeHandler(() => db({quotaError:true}), fetcher)(req(), r);
  assert.equal(r.code, 503); assert.equal(r.body.error, 'rate_check_unavailable'); assert.equal(calls, 0);
});
