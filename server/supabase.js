import { createClient } from '@supabase/supabase-js';

// This module is server-only. Never expose service role credentials to browsers.
export function createBackend() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export function sameOrigin(req) {
  try {
    const origin = new URL(req.headers.origin);
    return ['https:', 'http:'].includes(origin.protocol) && origin.host === req.headers.host;
  } catch { return false; }
}
export async function reviewerId(db, req) {
  const auth = req.headers.authorization || '';
  if (!/^Bearer \S+$/.test(auth)) return null;
  const { data, error } = await db.auth.getUser(auth.slice(7));
  if (error || !data.user) return null;
  const result = await db.from('research_reviewers').select('user_id').eq('user_id', data.user.id).maybeSingle();
  return !result.error && result.data ? data.user.id : null;
}
