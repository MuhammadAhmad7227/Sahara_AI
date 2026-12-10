// Bounded lexical retrieval over the reviewer-published service catalogue.
// This is not vector/semantic search; it cannot translate a query.
const STOP = new Set('a an and are as at be can do does for from how i in is it me my of on or please the to want what where which with you your services service'.split(' '));
const FIELDS = ['service_name', 'department', 'category', 'jurisdiction', 'procedure_summary', 'documents', 'application_steps'];
const safeText = value => typeof value === 'string' ? value.slice(0, 1200) : '';

export function queryTerms(query) {
  const terms = (typeof query === 'string' ? query : '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || [];
  return [...new Set(terms.filter(w => w.length >= 2 && !STOP.has(w)).map(w => w.slice(0, 40)))].slice(0, 6);
}

export async function retrievePublishedServices(db, query) {
  const terms = queryTerms(query);
  // Do not turn a vague/empty query into an arbitrary list of "matches".
  if (!terms.length) return { items: [], total_matching: 0, candidate_limit_reached: false };
  const conditions = terms.flatMap(w => FIELDS.map(field => `source->>${field}.ilike.%${w}%`));
  const result = await db.from('research_services').select('service_id,source', { count: 'exact' })
    .eq('publication_status', 'published').or(conditions.join(',')).order('service_id').limit(60);
  if (result.error) throw new Error('research_unavailable');
  const ranked = (result.data || []).map(({ service_id, source = {} }) => {
    const text = field => safeText(source?.[field]).normalize('NFKC').toLowerCase();
    const score = terms.reduce((sum, term) => sum + (text('service_name').includes(term) ? 8 : 0)
      + (text('department').includes(term) ? 3 : 0) + (text('category').includes(term) ? 3 : 0)
      + (text('jurisdiction').includes(term) ? 2 : 0)
      + ['procedure_summary', 'documents', 'application_steps'].reduce((n, f) => n + (text(f).includes(term) ? 1 : 0), 0), 0);
    return { score, item: { id: service_id, name: safeText(source?.service_name), category: safeText(source?.category), department: safeText(source?.department), jurisdiction: safeText(source?.jurisdiction), summary: safeText(source?.procedure_summary), documents: safeText(source?.documents), steps: safeText(source?.application_steps), fee: safeText(source?.fee), processing_time: safeText(source?.processing_time) } };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || String(a.item.id).localeCompare(String(b.item.id)));
  return { items: ranked.slice(0, 8).map(x => x.item), total_matching: result.count, candidate_limit_reached: (result.count ?? 0) > 60 };
}
