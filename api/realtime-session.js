import { createBackend, sameOrigin } from '../server/supabase.js';
import { classifyProviderLimit } from '../server/openai-errors.js';
import { claimRateWindow } from '../server/assistant-rate-limit.js';

// Verify Supabase authentication before making a provider request.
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
  if (!key) return fail(503, 'not_configured');

  if (!sameOrigin(req)) return fail(403, 'invalid_origin');
  const db = getBackend();
  if (!db) return fail(503, 'not_configured');
  const auth = req.headers.authorization || '';
  if (!/^Bearer \S+$/.test(auth)) return fail(401, 'sign_in_required');

  const { sdp, language } = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof sdp !== 'string' || !sdp.startsWith('v=0') || Buffer.byteLength(sdp) > 65536 || !['en', 'ur', 'pa'].includes(language)) {
    return fail(400, 'invalid_request');
  }
  try {
    const identity = await db.auth.getUser(auth.slice(7));
    if (identity.error || !identity.data?.user?.id) return fail(401, 'sign_in_required');
    let allowed;
    try { allowed = await claimRateWindow(db, identity.data.user.id); } catch { return fail(503, 'rate_check_unavailable'); }
    if (!allowed) { res.setHeader('Retry-After', '60'); return fail(429, 'app_rate_limit'); }
  } catch { return fail(503, 'authentication_unavailable'); }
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
    if (upstream.status === 429) return fail(429, await classifyProviderLimit(upstream));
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
