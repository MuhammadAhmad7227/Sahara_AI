// Shared database reservation across serverless instances; fail closed if unavailable.
function positiveInt(value, fallback, max) {
  if (value === undefined || value === '') return fallback;
  if (!/^[0-9]+$/.test(value)) throw new Error('invalid_rate_configuration');
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > max) throw new Error('invalid_rate_configuration');
  return number;
}
export async function claimRateWindow(db, userId) {
  const userLimit = positiveInt(process.env.ASSISTANT_USER_PER_MINUTE, 10, 120);
  const globalLimit = positiveInt(process.env.ASSISTANT_GLOBAL_PER_MINUTE, 100, 10000);
  const result = await db.rpc('claim_assistant_rate_window', { p_user_id: userId, p_user_limit: userLimit, p_global_limit: globalLimit });
  if (result.error || typeof result.data !== 'boolean') throw new Error('rate_check_unavailable');
  return result.data;
}
