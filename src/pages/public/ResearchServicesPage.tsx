import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type Service = { id: string; name: string; department: string; jurisdiction: string; category: string; summary: string; documents: string; steps: string; fee: string; processingTime: string; sourceVerificationNotes: string; reviewedAt: string };
type Result = { services: Service[]; page: number; pageSize: number; total: number };

export default function ResearchServicesPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    fetch(`/api/research-services?page=${page}`, { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error('Could not load published research services.');
      return r.json() as Promise<Result>;
    }).then(setData).catch(e => { if (e.name !== 'AbortError') setError('Could not load published research services. Please try again later.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page]);
  return <main className="container-page py-8 space-y-5">
    <Link className="text-brand-800 underline" to="/services">Back to demo catalogue</Link>
    <h1 className="text-3xl font-semibold">Published research services</h1>
    <p className="text-ink-600">Only records published by an authorized reviewer appear here. Source claims are attributed to the research and are not a guarantee; confirm details with the responsible office before acting.</p>
    {loading && <p role="status">Loading services…</p>}{error && <p role="alert">{error}</p>}
    {data && data.total === 0 && <p>No research services have been published yet.</p>}
    {data?.services.map(s => <article key={s.id} className="rounded-xl border border-ink-200 bg-white p-5 space-y-2 break-words">
      <h2 className="text-xl font-semibold">{s.name}</h2><p>{s.department} · {s.jurisdiction}</p><p>{s.summary}</p>
      <details><summary className="cursor-pointer font-medium">Details and source claims</summary><dl className="mt-3 space-y-3">{Object.entries({Category:s.category, Documents:s.documents, Steps:s.steps, Fee:s.fee, 'Processing time':s.processingTime, 'Source verification claim':s.sourceVerificationNotes, 'Reviewed at':s.reviewedAt}).map(([label,value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap">{value || 'Not recorded'}</dd></div>)}</dl></details>
    </article>)}
    {data && data.total > data.pageSize && <nav aria-label="Research service pages" className="flex gap-3 items-center"><button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="underline disabled:opacity-40">Previous</button><span>Page {page} of {Math.ceil(data.total / data.pageSize)}</span><button disabled={page * data.pageSize >= data.total} onClick={() => setPage(p => p + 1)} className="underline disabled:opacity-40">Next</button></nav>}
  </main>;
}
