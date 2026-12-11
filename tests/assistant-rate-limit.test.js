import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { claimRateWindow } from '../server/assistant-rate-limit.js';
const before = { ...process.env };
afterEach(() => { process.env = { ...before }; });
test('uses bounded defaults and only forwards identity and counters', async () => {
  delete process.env.ASSISTANT_USER_PER_MINUTE; delete process.env.ASSISTANT_GLOBAL_PER_MINUTE;
  let received;
  const result = await claimRateWindow({rpc: async (...args) => { received = args; return {data:true,error:null}; }}, 'example-user');
  assert.equal(result, true);
  assert.deepEqual(received, ['claim_assistant_rate_window', {p_user_id:'example-user',p_user_limit:10,p_global_limit:100}]);
});
test('invalid configuration and invalid storage responses fail closed', async () => {
  process.env.ASSISTANT_USER_PER_MINUTE = '0';
  let calls = 0; const db = {rpc: async () => {calls++; return {data:true,error:null};}};
  await assert.rejects(claimRateWindow(db, 'u'), /invalid_rate_configuration/); assert.equal(calls, 0);
  process.env.ASSISTANT_USER_PER_MINUTE = '10';
  await assert.rejects(claimRateWindow({rpc: async () => ({data:null,error:null})}, 'u'), /rate_check_unavailable/);
});
