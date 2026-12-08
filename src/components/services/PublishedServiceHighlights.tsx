import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type PublishedService = { id: string; name?: string; summary?: string; category?: string; department?: string; jurisdiction?: string };
type Result = { services: PublishedService[]; total: number };

/** The same published-only API powers the public listing and this homepage preview. */
export function PublishedServiceHighlights() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult(null); setError(false);
    fetch('/api/research-services?page=1', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Service request failed');
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || !Array.isArray((data as Result).services) || typeof (data as Result).total !== 'number') throw new Error('Invalid response');
        return data as Result;
      })
      .then(setResult)
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);
  const categories = [...new Set((result?.services ?? []).map(service => service.category?.trim()).filter((category): category is string => Boolean(category)))];
  return <section className="container-page py-14 sm:py-20" aria-labelledby="published-services">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">From the research catalogue</p>
        <h2 id="published-services" className="mt-2 text-2xl font-semibold text-ink-950 sm:text-3xl">Published services</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">Records are published by a reviewer. Publication does not guarantee accuracy; confirm important details with the responsible office.</p>
      </div>
      <Link to="/services" className="font-semibold text-brand-800 underline underline-offset-4">Browse all published services</Link>
    </div>
    {!result && !error && <p role="status" className="rounded-xl border border-ink-200 bg-white p-5">Loading published services…</p>}
    {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5"><p>Services could not be loaded. Please try again.</p><button className="mt-2 font-semibold underline" onClick={() => setAttempt(n => n + 1)}>Retry</button></div>}
    {result && result.services.length === 0 && <p className="rounded-xl border border-ink-200 bg-white p-5">No research services have been published yet. They will appear here after review and publication.</p>}
    {result && result.services.length > 0 && <>
      {categories.length > 0 && <div className="mb-5"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">Categories in this selection</p><ul className="flex flex-wrap gap-2">{categories.map(category => <li key={category} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800 break-words">{category}</li>)}</ul></div>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{result.services.slice(0, 4).map(service => <article key={service.id} className="flex min-w-0 flex-col rounded-2xl border border-brand-900/10 bg-white p-5 shadow-1 transition-shadow hover:shadow-2">
        {service.category && <p className="text-xs font-semibold uppercase tracking-wide text-brand-700 break-words">{service.category}</p>}
        <h3 className="mt-2 text-lg font-semibold text-ink-950 break-words">{service.name || 'Unnamed service'}</h3>
        {(service.department || service.jurisdiction) && <p className="mt-1 text-xs text-ink-500 break-words">{[service.department, service.jurisdiction].filter(Boolean).join(' · ')}</p>}
        {service.summary && <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-ink-600 break-words">{service.summary}</p>}
        <Link to={`/services#service-${encodeURIComponent(service.id)}`} className="mt-4 pt-1 text-sm font-semibold text-brand-800 underline underline-offset-4">View service details</Link>
      </article>)}</div>
    </>}
  </section>;
}
