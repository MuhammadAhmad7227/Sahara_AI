import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

type Service = { id: string; name: string; department: string; jurisdiction: string; category: string; summary: string; documents: string; steps: string; fee: string; processingTime: string; sourceVerificationNotes: string; reviewedAt: string; links?: Record<string, unknown> };
type Result = { services: Service[]; page: number; pageSize: number; total: number };
type Filters = { q: string; department: string; category: string; jurisdiction: string };
const emptyFilters: Filters = { q: '', department: '', category: '', jurisdiction: '' };

function safeLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try { const url = new URL(value); return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null; } catch { return null; }
}

export default function ResearchServicesPage() {
  const [searchParams] = useSearchParams();
  const selectedId = searchParams.get('id');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Filters>(() => ({ ...emptyFilters, q: searchParams.get('q') ?? '' }));
  const [filters, setFilters] = useState<Filters>(() => ({ ...emptyFilters, q: searchParams.get('q') ?? '' }));
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    const query = new URLSearchParams({ page: String(selectedId ? 1 : page) });
    if (selectedId) query.set('id', selectedId);
    else for (const [key, value] of Object.entries(filters)) if (value.trim()) query.set(key, value.trim());
    fetch(`/api/research-services?${query}`, { signal: controller.signal }).then(async r => {
      if (r.status === 400) throw new Error('Use letters or numbers and no more than six words in each search field.');
      if (!r.ok) throw new Error('Could not load published research services. Please try again later.');
      return r.json() as Promise<Result>;
    }).then(setData).catch(e => { if (e.name !== 'AbortError') setError(e instanceof Error ? e.message : 'Could not load published research services. Please try again later.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, filters, retry, selectedId]);
  return <div className="container-page py-8 space-y-5">
    <Link className="text-brand-800 underline" to="/">Back to home</Link>
    <h1 className="text-3xl font-semibold">Published research services</h1>
    <p className="text-ink-600">Only records published by an authorized reviewer appear here. Source claims are attributed to the research and are not a guarantee; confirm details with the responsible office before acting.</p>
    {selectedId ? <Link to="/services" className="text-brand-800 underline">Browse all published services</Link> : <form className="rounded-xl border border-ink-200 bg-white p-4 space-y-4" onSubmit={event => { event.preventDefault(); setPage(1); setFilters({ ...draft }); }}>
      <h2 className="font-semibold text-ink-950">Search published services</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([{ key: 'q', label: 'Keywords' }, { key: 'department', label: 'Department' }, { key: 'category', label: 'Category' }, { key: 'jurisdiction', label: 'Location or jurisdiction' }] as const).map(({ key, label }) => <label key={key} className="block text-sm font-medium text-ink-800">{label}<input className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-ink-950" dir="auto" maxLength={100} value={draft[key]} onChange={event => setDraft(current => ({ ...current, [key]: event.target.value }))} /></label>)}
      </div>
      <div className="flex flex-wrap gap-3"><button type="submit" className="rounded-lg bg-brand-900 px-4 py-2 text-sm font-semibold text-white">Search</button><button type="button" className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-semibold text-ink-800" onClick={() => { setDraft(emptyFilters); setFilters(emptyFilters); setPage(1); }}>Clear filters</button></div>
      <p className="text-xs text-ink-600">Search covers published research only, using the wording in the records. Try English if a search in another language returns no results. Use up to six words per field; punctuation is treated as a separator.</p>
    </form>}
    {loading && <p role="status">Loading services…</p>}{error && <div role="alert"><p>{error}</p><button className="mt-2 underline" type="button" onClick={() => setRetry(n => n + 1)}>Try again</button></div>}
    {data && data.total === 0 && <p>{selectedId ? 'This service is unavailable or is not published.' : Object.values(filters).some(Boolean) ? 'No published services match these filters. Try different words.' : 'No research services have been published yet.'}</p>}
    {data && data.total > 0 && <p role="status">{data.total} published {data.total === 1 ? 'service' : 'services'} found.</p>}
    {data?.services.map(s => <article id={`service-${encodeURIComponent(s.id)}`} key={s.id} className="rounded-xl border border-ink-200 bg-white p-5 space-y-2 break-words">
      <h2 className="text-xl font-semibold" dir="auto">{s.name}</h2><p><span dir="auto">{s.department}</span> · <span dir="auto">{s.jurisdiction}</span></p><p dir="auto">{s.summary}</p>
      <details open={selectedId === s.id || undefined}><summary className="cursor-pointer font-medium">Details and source claims</summary><dl className="mt-3 space-y-3">{Object.entries({Category:s.category, Documents:s.documents, Steps:s.steps, Fee:s.fee, 'Processing time':s.processingTime, 'Source verification claim':s.sourceVerificationNotes, 'Reviewed at':s.reviewedAt}).map(([label,value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap" dir="auto">{value || 'Not recorded'}</dd></div>)}</dl>{s.links && <div className="mt-4"><p className="font-semibold">Source links from research</p><p className="text-sm text-ink-600">These links are supplied by the research and are not a guarantee of accuracy.</p><ul className="mt-2 space-y-1">{Object.entries(s.links).map(([label, value]) => { const href = safeLink(value); return href ? <li key={label}><a className="break-all text-brand-800 underline" href={href} target="_blank" rel="noopener noreferrer">{label.replace(/_/g, ' ')}: {href}</a></li> : null; })}</ul></div>}</details>
    </article>)}
    {data && data.total > data.pageSize && <nav aria-label="Research service pages" className="flex gap-3 items-center"><button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="underline disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(data.total / data.pageSize)}</span><button disabled={page * data.pageSize >= data.total} onClick={() => setPage(p => p + 1)} className="underline disabled:opacity-40">Next</button></nav>}
  </div>;
}
