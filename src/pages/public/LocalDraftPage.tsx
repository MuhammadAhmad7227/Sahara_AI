import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/common/Feedback';

/** A user-authored local draft, not an application submission service. */
export default function LocalDraftPage() {
  const complaint = useLocation().pathname === '/complaints';
  const [office, setOffice] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [draft, setDraft] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const input = 'mt-1 block w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-ink-900';
  function create(e: React.FormEvent) {
    e.preventDefault();
    setDraft(`To: ${office.trim()}\nSubject: ${subject.trim()}\n\nRespected Sir/Madam,\n\n${details.trim()}\n\nSincerely,\n${name.trim()}`);
    setCopyStatus('');
  }
  async function copy() {
    try { await navigator.clipboard.writeText(draft); setCopyStatus('Draft copied.'); }
    catch { setCopyStatus('Copy failed. Select the text and copy it manually.'); }
  }
  return <div className="container-page py-8">
    <PageHeader eyebrow="Local drafting tool" title={complaint ? 'Prepare a complaint' : 'Prepare an application'} description="Create a simple draft from your own words. Review it carefully and submit it yourself through the appropriate official channel." />
    <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Nothing is submitted or saved by this tool. Your draft stays in this page until you leave or refresh it. Avoid entering sensitive information on a shared device.</p>
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <form onSubmit={create} className="space-y-4 rounded-xl border border-ink-200 bg-white p-5">
        <label className="block text-sm font-medium">Recipient or office<input required maxLength={200} className={input} value={office} onChange={e => setOffice(e.target.value)} /></label>
        <label className="block text-sm font-medium">Subject<input required maxLength={200} className={input} value={subject} onChange={e => setSubject(e.target.value)} /></label>
        <label className="block text-sm font-medium">Details and request<textarea required maxLength={5000} rows={8} className={input} value={details} onChange={e => setDetails(e.target.value)} /></label>
        <label className="block text-sm font-medium">Your name<input required maxLength={200} className={input} value={name} onChange={e => setName(e.target.value)} /></label>
        <button className="rounded-lg bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900" type="submit">Create draft</button>
      </form>
      <section className="rounded-xl border border-ink-200 bg-white p-5" aria-labelledby="draft-title"><h2 id="draft-title" className="text-lg font-semibold">Your draft</h2>
        {draft ? <><label className="mt-3 block text-sm font-medium" htmlFor="draft-text">Edit before copying</label><textarea id="draft-text" className={input} rows={14} value={draft} onChange={e => setDraft(e.target.value)} /><button type="button" onClick={copy} className="mt-3 rounded-lg border border-brand-800 px-4 py-2 text-sm font-semibold text-brand-800">Copy draft</button><p className="mt-2 text-sm" role="status">{copyStatus}</p></> : <p className="mt-3 text-sm text-ink-600">Complete the form to create an editable draft.</p>}
      </section>
    </div>
  </div>;
}
