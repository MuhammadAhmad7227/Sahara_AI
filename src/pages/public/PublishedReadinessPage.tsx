import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/common/Feedback';

type RecordItem = { id: string; name: string; department: string; jurisdiction: string; documents: string };
type Result = { services: RecordItem[]; total: number; page: number; pageSize: number };

export default function PublishedReadinessPage() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [selected, setSelected] = useState<RecordItem | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setResult(null); setError('');
    const params = new URLSearchParams({ page: String(page) }); if (query) params.set('q', query);
    fetch(`/api/research-services?${params}`, { signal: controller.signal }).then(async response => {
      if (response.status === 400) throw new Error('Use up to six search words.');
      if (!response.ok) throw new Error('Could not load published services. Please try again.');
      return response.json() as Promise<Result>;
    }).then(setResult).catch(e => { if (e.name !== 'AbortError') setError(e.message || 'Could not load services.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, page]);
  return <div className="container-page py-8">
    <PageHeader eyebrow="Readiness" title="Review documents for a service" description="Compare your own notes with the document information in published research. The responsible office decides what is required and whether an application is accepted." />
    <form className="mt-6 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); setSelected(null); setNotes(''); setPage(1); setQuery(input.trim()); }}>
      <label className="block flex-1 min-w-48 text-sm font-semibold">Search published services<input dir="auto" maxLength={100} value={input} onChange={e => setInput(e.target.value)} className="mt-1 w-full rounded-lg border border-ink-300 bg-white px-3 py-2" /></label>
      <button type="submit" className="rounded-lg bg-brand-800 px-4 py-2 text-white">Search</button>
    </form>
    <p className="mt-2 text-sm text-ink-600">Search uses the wording in published records; try English if needed. Details can be incomplete or outdated.</p>
    {loading && <p role="status" className="mt-4">Loading services…</p>}{error && <p role="alert" className="mt-4 text-red-800">{error}</p>}
    {result && <div className="mt-4"><p className="text-sm">{result.total} published services found.</p><ul className="mt-3 grid gap-2 sm:grid-cols-2">{result.services.map(s => <li key={s.id}><button type="button" onClick={() => { setSelected(s); setNotes(''); }} className="w-full rounded-lg border border-ink-200 bg-white p-3 text-left hover:border-brand-700"><span className="font-semibold" dir="auto">{s.name}</span><span className="mt-1 block text-sm text-ink-600" dir="auto">{s.department} · {s.jurisdiction}</span></button></li>)}</ul>
      {result.total > result.pageSize && <nav aria-label="Service pages" className="mt-4 flex gap-4"><button type="button" disabled={page === 1} onClick={() => setPage(p => p - 1)} className="underline disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(result.total / result.pageSize)}</span><button type="button" disabled={page * result.pageSize >= result.total} onClick={() => setPage(p => p + 1)} className="underline disabled:opacity-40">Next</button></nav>}
    </div>}
    {selected && <section className="mt-6 rounded-xl border border-ink-200 bg-white p-5" aria-labelledby="selected-service"><h2 id="selected-service" className="text-xl font-semibold" dir="auto">{selected.name}</h2><h3 className="mt-4 font-semibold">Documents recorded in research</h3><p className="mt-2 whitespace-pre-wrap" dir="auto">{selected.documents || 'No document information is recorded for this service.'}</p><p className="mt-3 text-sm text-ink-600">This is research information, not a verified or complete checklist. Confirm details with the responsible office.</p><Link to={`/services?id=${encodeURIComponent(selected.id)}`} className="mt-3 inline-block text-brand-800 underline">View full record and source links</Link><label className="mt-5 block text-sm font-semibold">Your private notes (not saved)<textarea rows={5} dir="auto" value={notes} onChange={e => setNotes(e.target.value)} className="mt-2 w-full rounded-lg border border-ink-300 p-3 font-normal" placeholder="Write what you have or still need to confirm" /></label><p className="mt-2 text-sm text-ink-600">Notes remain on this page only and are lost when you leave or refresh.</p></section>}
  </div>;
}
