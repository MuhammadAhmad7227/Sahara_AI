import { createBackend } from '../server/supabase.js';

// Public API returns reviewed records only. Dataset claims aren't our verification.
export function makeHandler(getBackend = createBackend) {
return async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'method_not_allowed' }); }
  const db = getBackend();
  if (!db) return res.status(503).json({ error: 'not_configured' });
  const page = Number(req.query?.page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 1000) return res.status(400).json({ error: 'invalid_page' });
  try {
    const { data, error, count } = await db.from('research_services')
      .select('service_id,source,candidate_links,reviewed_at', { count: 'exact' })
      .eq('publication_status', 'published').order('service_id').range((page - 1) * 20, page * 20 - 1);
    if (error) throw error;
    // Explicitly do not expose internal evidence notes, raw review notes or reviewer IDs.
    const services = data.map(({ service_id, source, candidate_links, reviewed_at }) => ({
      id: service_id, name: source.service_name, department: source.department,
      jurisdiction: source.jurisdiction, category: source.category,
      summary: source.procedure_summary, documents: source.documents, steps: source.application_steps,
      fee: source.fee, processingTime: source.processing_time, links: candidate_links,
      sourceVerificationNotes: source.verification_status, reviewedAt: reviewed_at,
    }));
    return res.status(200).json({ services, page, pageSize: 20, total: count });
  } catch { return res.status(502).json({ error: 'service_unavailable' }); }
}
}

export default makeHandler();
