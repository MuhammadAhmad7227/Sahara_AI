import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/common/Feedback';

type Service = { id: string; name: string; department: string; jurisdiction: string; category: string; summary: string };
type SearchResult = { services: Service[]; total: number; pageSize: number };

/** Search existing published research; no eligibility, completeness or verification claims. */
export default function ResearchTopicsPage() {
  const welfare = useLocation().pathname === '/welfare';
  const topics = welfare
    ? ['welfare', 'zakat', 'disability', 'scholarship', 'income support']
    : ['law', 'tax', 'land', 'police', 'labour'];
  const initial = welfare ? 'welfare' : 'law';
  const [input, setInput] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // The same route component can be reused when a user follows another menu link.
  useEffect(() => { setInput(initial); setQuery(initial); setPage(1); }, [initial]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setResult(null); setError('');
    const params = new URLSearchParams({ q: query, page: String(page) });
    fetch(`/api/research-services?${params}`, { signal: controller.signal }).then(async response => {
      if (response.status === 400) throw new Error('Enter up to six search words using letters or numbers.');
      if (!response.ok) throw new Error('Published research could not be loaded. Please try again.');
      return response.json() as Promise<SearchResult>;
    }).then(data => { if (!controller.signal.aborted) setResult(data); }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Published research could not be loaded.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, page, revision]);
  function search(term: string) { setInput(term); setQuery(term.trim()); setPage(1); }
  return <div className="container-page py-8">
    <PageHeader eyebrow="Published research" title={welfare ? 'Explore welfare-related research' : 'Explore legal and civic research'} description={welfare ? 'Find published service records that mention welfare programmes and related support.' : 'Find published service records related to civic and legal topics.'} />
    <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{welfare ? 'This is a keyword search, not an eligibility checker or a complete list of programmes. Publication does not guarantee current availability. Confirm requirements and applications with the responsible office.' : 'This is a keyword search of service research, not a complete collection of laws or legal advice. Records may be incomplete or outdated; consult the responsible authority or a qualified lawyer.'}</p>
    <form className="mt-6 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); if (input.trim()) search(input); }}>
      <label className="min-w-48 flex-1 text-sm font-semibold">Search published research<input dir="auto" maxLength={100} value={input} onChange={e => setInput(e.target.value)} className="mt-1 block w-full rounded-lg border border-ink-300 bg-white px-3 py-2" /></label>
      <button type="submit" disabled={!input.trim()} className="rounded-lg bg-brand-800 px-4 py-2 text-white disabled:opacity-50">Search</button>
    </form>
    <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Suggested searches"><span className="text-sm text-ink-600">Try:</span>{topics.map(topic => <button key={topic} type="button" onClick={() => search(topic)} className="rounded-full border border-ink-300 bg-white px-3 py-1 text-sm text-brand-900 hover:border-brand-700">{topic}</button>)}</div>
    <p className="mt-3 text-sm text-ink-600">Searches match the wording in records, including results outside this topic. Try English if another language returns no results.</p>
    {loading && <p role="status" className="mt-6">Loading published research…</p>}
    {error && <div role="alert" className="mt-6 text-red-800"><p>{error}</p><button type="button" className="mt-2 underline" onClick={() => setRevision(n => n + 1)}>Try again</button></div>}
    {result && <section className="mt-6" aria-label="Search results"><p role="status" className="text-sm">{result.total} published {result.total === 1 ? 'record' : 'records'} found for “{query}”.</p>
      {result.total === 0 && <p className="mt-3 text-ink-600">No matching records. Try another search or browse the full directory.</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">{result.services.map(item => <li key={item.id} className="min-w-0 rounded-xl border border-ink-200 bg-white p-4"><h2 className="text-lg font-semibold" dir="auto">{item.name}</h2><p className="mt-1 text-sm text-ink-600" dir="auto">{item.department} · {item.jurisdiction}</p><p className="mt-2 break-words text-sm" dir="auto">{item.summary || 'No summary recorded.'}</p><Link className="mt-3 inline-block text-sm font-medium text-brand-800 underline" to={`/services?id=${encodeURIComponent(item.id)}`}>View record and source links</Link></li>)}</ul>
      {result.total > result.pageSize && <nav className="mt-5 flex gap-4" aria-label="Research result pages"><button type="button" disabled={page === 1} className="underline disabled:opacity-40" onClick={() => setPage(n => n - 1)}>Previous</button><span>Page {page} of {Math.ceil(result.total / result.pageSize)}</span><button type="button" disabled={page * result.pageSize >= result.total} className="underline disabled:opacity-40" onClick={() => setPage(n => n + 1)}>Next</button></nav>}
    </section>}
    <Link className="mt-7 inline-block text-brand-800 underline" to="/services">Browse all published services</Link>
  </div>;
}
