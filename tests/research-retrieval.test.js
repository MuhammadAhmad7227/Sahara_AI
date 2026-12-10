import { test } from 'node:test';
import assert from 'node:assert/strict';
import { queryTerms, retrievePublishedServices } from '../server/research-retrieval.js';

test('query terms are bounded, safe for PostgREST filters, and preserve Urdu marks', () => {
  assert.deepEqual(queryTerms('How can I get a birth certificate?'), ['get', 'birth', 'certificate']);
  assert.deepEqual(queryTerms('پیدائش، سرٹیفکیٹ'), ['پیدائش', 'سرٹیفکیٹ']);
  assert.ok(!queryTerms('birth),publication_status.eq.draft').some(t => /[(),.%]/.test(t)));
  assert.ok(queryTerms('one two three four five six seven').length <= 6);
});

test('retrieval limits to published records, ranks service names, and does not invent matches', async () => {
  const calls = []; const q = { select() { return q; }, eq(...x) { calls.push(x); return q; }, or(x) { calls.push(x); return q; }, order() { return q; }, async limit(n) { assert.equal(n, 60); return { count: 2, data: [{service_id:'B',source:{service_name:'Other',documents:'birth'}}, {service_id:'A',source:{service_name:'Birth registration'}}] }; } };
  const db = { from(name) { assert.equal(name, 'research_services'); return q; } };
  const result = await retrievePublishedServices(db, 'birth');
  assert.deepEqual(result.items.map(x => x.id), ['A','B']);
  assert.deepEqual(calls[0], ['publication_status', 'published']);
  assert.deepEqual((await retrievePublishedServices(db, 'please help me')).items, []); // only matching returned content is retained
});

test('retrieval fails closed on database errors', async () => {
  const q = { select() { return q; }, eq() { return q; }, or() { return q; }, order() { return q; }, async limit() { return {error: {message: 'private'}}; } };
  await assert.rejects(retrievePublishedServices({from: () => q}, 'birth'), /research_unavailable/);
});
