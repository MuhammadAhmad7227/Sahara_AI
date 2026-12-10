import { timingSafeEqual } from 'node:crypto';
import { createBackend, sameOrigin } from '../server/supabase.js';

// Demo accounts are client-side only; never treat them as authentication here.
// This gate is an interim private-preview control, not public-production auth.
export function makeHandler(getBackend = createBackend, callFetch = (...args) => fetch(...args)) {
return async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = (status, error) => res.status(status).json({ error });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(405, 'method_not_allowed');
  }
  const key = process.env.OPENAI_API_KEY;
  const code = process.env.VOICE_ACCESS_CODE;
  if (!key || !code || Buffer.byteLength(code) < 32) return fail(503, 'not_configured');
  const provided = typeof req.headers['x-voice-access-code'] === 'string' ? req.headers['x-voice-access-code'] : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(code);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return fail(403, 'access_denied');

  if (!sameOrigin(req)) return fail(403, 'invalid_origin');
  const db = getBackend();
  const userLimit = Number(process.env.ASSISTANT_DAILY_USER_LIMIT);
  const globalLimit = Number(process.env.ASSISTANT_DAILY_GLOBAL_LIMIT);
  if (!db || !Number.isInteger(userLimit) || userLimit < 1 || userLimit > 100 || !Number.isInteger(globalLimit) || globalLimit < 1 || globalLimit > 10000) return fail(503, 'not_configured');
  const auth = req.headers.authorization || '';
  if (!/^Bearer \S+$/.test(auth)) return fail(401, 'sign_in_required');

  const { sdp, language } = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof sdp !== 'string' || !sdp.startsWith('v=0') || Buffer.byteLength(sdp) > 65536 || !['en', 'ur', 'pa'].includes(language)) {
    return fail(400, 'invalid_request');
  }
  try {
    const identity = await db.auth.getUser(auth.slice(7));
    if (identity.error || !identity.data?.user?.id) return fail(401, 'sign_in_required');
    // Voice session starts share the text assistant's daily/minute request budget.
    const reservation = await db.rpc('claim_assistant_request', { p_user_id: identity.data.user.id, p_user_limit: userLimit, p_global_limit: globalLimit });
    if (reservation.error || typeof reservation.data !== 'boolean') return fail(503, 'usage_controls_unavailable');
    if (!reservation.data) return fail(429, 'usage_limit_reached');
  } catch { return fail(503, 'usage_controls_unavailable'); }
  const languages = { en: 'English', ur: 'Urdu', pa: 'Punjabi (Shahmukhi)' };
  const session = {
    type: 'realtime',
    model: process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime-2.1',
    instructions: `You are Sahara AI, an independent civic information assistant, not a government service. Respond naturally in ${languages[language]} by default, and accommodate a different language if requested. Be concise, clear and empathetic. You have no access to verified official records, current fees, deadlines, eligibility, live government databases, or web browsing. Never invent or assert those details as verified, never claim to have checked a source, and never imply you can submit applications. Explain uncertainty and advise the user to confirm important details with the relevant official office using independently obtained contact details. The site contains owner-provided research records, but you cannot access them in this voice session. Do not describe them as demonstration data or claim their contents have been verified. Do not request passwords, OTPs, PINs, bank details, or other secrets. Do not provide definitive legal, medical, or fraud verdicts.`,
    audio: { input: { transcription: { model: process.env.OPENAI_TRANSCRIPTION_MODEL || 'gpt-transcribe' }, turn_detection: { type: 'server_vad', create_response: true, interrupt_response: true } }, output: { voice: 'marin' } },
  };
  const form = new FormData();
  form.set('sdp', sdp);
  form.set('session', JSON.stringify(session));
  try {
    const upstream = await callFetch('https://api.openai.com/v1/realtime/calls', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    if (!upstream.ok) return fail(502, 'provider_unavailable');
    const answer = await upstream.text();
    if (!answer.startsWith('v=0') || answer.length > 65536) return fail(502, 'provider_unavailable');
    res.setHeader('Content-Type', 'application/sdp');
    return res.status(200).send(answer);
  } catch {
    return fail(502, 'provider_unavailable');
  }
}

}

export default makeHandler();
