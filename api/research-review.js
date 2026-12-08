import { createBackend, reviewerId, sameOrigin } from '../server/supabase.js';

// Supabase Auth token plus an explicit server-side reviewer grant is required.
export function makeHandler(getBackend = createBackend) {
return async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'method_not_allowed' }); }
  const db = getBackend();
  if (!db) return res.status(503).json({ error: 'not_configured' });
  if (req.method === 'POST' && !sameOrigin(req)) return res.status(403).json({ error: 'invalid_origin' });
  try {
    const userId = await reviewerId(db, req);
    if (!userId) return res.status(403).json({ error: 'reviewer_required' });
    if (req.method === 'GET') {
      const page = Number(req.query?.page ?? 1);
      if (!Number.isInteger(page) || page < 1 || page > 1000) return res.status(400).json({ error: 'invalid_page' });
      const { data, error, count } = await db.from('research_services').select('*', { count: 'exact' }).order('service_id').range((page - 1) * 20, page * 20 - 1);
      if (error) throw error;
      return res.status(200).json({ records: data, page, pageSize: 20, total: count });
    }
    const { id, version, status, note } = req.body || {};
    if (typeof id !== 'string' || !/^SRV-\d{1,8}$/.test(id) || !Number.isInteger(version) || version < 1 || !['published','needs_review'].includes(status) || typeof note !== 'string' || note.trim().length < 10 || note.length > 2000) return res.status(400).json({ error: 'invalid_review' });
    const { data, error } = await db.rpc('review_research_service', { p_id: id, p_expected_version: version, p_status: status, p_note: note, p_reviewer: userId });
    if (error) {
      if (error.message.includes('version_conflict')) return res.status(409).json({ error: 'version_conflict' });
      if (error.message.includes('service_not_found')) return res.status(404).json({ error: 'service_not_found' });
      throw error;
    }
    return res.status(200).json({ record: data });
  } catch { return res.status(502).json({ error: 'service_unavailable' }); }
}
}

export default makeHandler();
