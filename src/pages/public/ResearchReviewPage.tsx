import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useState } from 'react';

type RecordItem = { service_id: string; source: Record<string, string | null>; candidate_links: Record<string, string | null>; publication_status: string; version: number };
type Results = { records: RecordItem[]; total: number; pageSize: number };
const inputClass = 'w-full rounded-lg border border-ink-200 bg-white p-2';
export default function ResearchReviewPage() {
  const client = useMemo<SupabaseClient | null>(() => {
    const url = import.meta.env.VITE_SUPABASE_URL; const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false } }) : null;
  }, []);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [token, setToken] = useState(''); const [page, setPage] = useState(1); const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<Results | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<Record<string, RecordItem>>({});
  const [bulkNote, setBulkNote] = useState(''); const [bulkConfirmed, setBulkConfirmed] = useState(false); const [bulkStatus, setBulkStatus] = useState('');
  const [notes, setNotes] = useState<Record<string,string>>({}); const [checked, setChecked] = useState<Record<string,boolean>>({});
  useEffect(() => {
    if (!client) return;
    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => { setToken(session?.access_token ?? ''); if (!session) { setData(null); setSelection({}); setBulkConfirmed(false); } });
    return () => { subscription.subscription.unsubscribe(); };
  }, [client]);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController(); setData(null); setError('');
    fetch(`/api/research-review?page=${page}`, { signal: controller.signal, headers: { Authorization: `Bearer ${token}` } }).then(async r => {
      if (r.status === 403) throw new Error('Your account does not have reviewer access.');
      if (!r.ok) throw new Error('Unable to load the review queue.');
      return r.json() as Promise<Results>;
    }).then(setData).catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [token, page, refresh]);
  async function signIn(e: React.FormEvent) {
    e.preventDefault(); if (!client) return; setBusy(true); setError('');
    try { const { error: authError } = await client.auth.signInWithPassword({ email, password }); if (authError) setError('Sign-in failed. Check your credentials and account status.'); else { setPassword(''); setPage(1); } }
    catch { setError('Unable to contact the authentication service.'); } finally { setBusy(false); }
  }
  async function review(item: RecordItem, status: 'published' | 'needs_review') {
    const note = (notes[item.service_id] || '').trim();
    if (note.length < 10 || note.length > 2000) { setError('Review notes must be 10–2000 characters.'); return; }
    if (status === 'published' && !checked[item.service_id]) { setError('Confirm that you reviewed all public fields and sources before publishing.'); return; }
    if (status === 'published' && !window.confirm('Publish this record publicly? Check all fields and sources first.')) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/research-review', { method:'POST', headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body: JSON.stringify({ id:item.service_id, version:item.version, status, note }) });
      if (r.status === 409) throw new Error('This record changed. Reload the queue and review the latest version.');
      if (!r.ok) throw new Error('Review could not be saved. Check your access and try again.');
      setSelection(prev => { const next = { ...prev }; delete next[item.service_id]; return next; }); setBulkConfirmed(false); setNotes(prev => ({ ...prev, [item.service_id]: '' })); setChecked(prev => ({ ...prev, [item.service_id]: false })); setRefresh(n => n + 1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Review could not be saved.'); } finally { setBusy(false); }
  }
  async function selectAll() {
    if (!data || !token) return;
    setBusy(true); setError(''); setBulkStatus('Loading all pages…'); setBulkConfirmed(false);
    try {
      const records: RecordItem[] = [];
      const pages = Math.ceil(data.total / data.pageSize);
      for (let p = 1; p <= pages; p++) {
        const response = await fetch(`/api/research-review?page=${p}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error('Unable to load all records. No selection was changed.');
        const result = await response.json() as Results;
        if (result.total !== data.total || result.pageSize !== data.pageSize) throw new Error('Queue changed while selecting. Reload and try again.');
        records.push(...result.records);
      }
      if (records.length !== data.total || new Set(records.map(r => r.service_id)).size !== records.length) throw new Error('Queue changed while selecting. Reload and try again.');
      const pending = records.filter(r => r.publication_status !== 'published');
      setSelection(Object.fromEntries(pending.map(r => [r.service_id, r])));
      setBulkStatus(`Selected ${pending.length} unpublished records across all pages. Published records are excluded.`);
    } catch (e) { setBulkStatus(''); setError(e instanceof Error ? e.message : 'Selection failed.'); }
    finally { setBusy(false); }
  }
  async function publishSelected() {
    const items = Object.values(selection); const note = bulkNote.trim();
    if (!items.length) { setError('Select at least one unpublished record.'); return; }
    if (note.length < 10 || note.length > 2000) { setError('Bulk review note must be 10–2000 characters.'); return; }
    if (!bulkConfirmed) { setError('Confirm that every selected record and source has been reviewed.'); return; }
    if (!window.confirm(`Publish ${items.length} selected records publicly? This cannot be undone as one operation. Only continue if you reviewed each record and its sources.`)) return;
    setBusy(true); setError(''); let completed = 0;
    try {
      for (const item of items) {
        setBulkStatus(`Publishing ${completed + 1} of ${items.length}…`);
        let response: Response;
        try { response = await fetch('/api/research-review', { method: 'POST', headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body: JSON.stringify({ id:item.service_id, version:item.version, status:'published', note }) }); }
        catch { throw new Error(`Stopped at ${item.service_id}: network error. Its result is unknown; reload and reconcile before retrying.`); }
        if (!response.ok) throw new Error(`Stopped at ${item.service_id} (${response.status === 409 ? 'record changed; reload and review it again' : 'request failed'}). Remaining records were not attempted.`);
        completed++;
        setSelection(previous => { const next = { ...previous }; delete next[item.service_id]; return next; });
      }
      setBulkStatus(`Published ${completed} records. Each publication was recorded separately.`);
      setBulkNote('');
    } catch (e) { setError(`${completed} records confirmed published. ${e instanceof Error ? e.message : 'Stopped; reconcile before retrying.'}`); setBulkStatus(''); }
    finally { setBulkConfirmed(false); setBusy(false); setRefresh(n => n + 1); }
  }
  return <main className="container-page py-8 space-y-5"><h1 className="text-3xl font-semibold">Research review</h1><p>Private reviewer sign-in is separate from the site's demo login. Review every public field and its sources before publishing. Original verification statements are source claims, not independent proof.</p>
    {!client && <p role="alert">Reviewer sign-in is not configured. Set the public Supabase URL and publishable key for this deployment.</p>}
    {error && <p role="alert" className="rounded border border-red-300 p-3">{error}</p>}
    {client && !token && <form onSubmit={signIn} className="max-w-md space-y-3"><label className="block">Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className={inputClass}/></label><label className="block">Password<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass}/></label><button disabled={busy} className="rounded bg-brand-800 px-4 py-2 text-white">Sign in</button></form>}
    {client && token && <><button onClick={() => { void client.auth.signOut(); }} className="underline">Sign out</button>{!data && !error && <p role="status">Loading review queue…</p>}{data && <><p>{data.total} records · page {page}</p><section className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3"><h2 className="text-xl font-semibold">Bulk publication</h2><p>Select all includes every unpublished record across all pages, including records marked needs review. Only publish after personally reviewing every selected record and source. This cannot correct incomplete or conflicting data.</p><div className="flex flex-wrap gap-3"><button disabled={busy} onClick={() => { const pending = data.records.filter(item => item.publication_status !== 'published'); setSelection(prev => ({ ...prev, ...Object.fromEntries(pending.map(item => [item.service_id, item])) })); setBulkConfirmed(false); setBulkStatus(`Added ${pending.length} unpublished records from page ${page}.`); }} className="rounded border border-ink-300 bg-white px-3 py-2">Select current page</button><button disabled={busy} onClick={() => void selectAll()} className="rounded border border-ink-300 bg-white px-3 py-2">Select all unpublished records</button><button disabled={busy || !Object.keys(selection).length} onClick={() => { setSelection({}); setBulkConfirmed(false); setBulkStatus('Selection cleared.'); }} className="underline disabled:opacity-40">Clear selection</button></div><p aria-live="polite">{Object.keys(selection).length} selected. {bulkStatus}</p><label className="block">Bulk review note (applied to every selected record)<textarea className={inputClass} maxLength={2000} value={bulkNote} onChange={e => setBulkNote(e.target.value)}/></label><label className="flex items-start gap-2"><input type="checkbox" checked={bulkConfirmed} onChange={e => setBulkConfirmed(e.target.checked)}/>I have reviewed every selected record and all its public fields and sources.</label><button disabled={busy || !Object.keys(selection).length} onClick={() => void publishSelected()} className="rounded bg-brand-800 px-4 py-2 text-white disabled:opacity-40">Publish selected records</button><p className="text-sm">Records are published individually. If interrupted, some may already be public; check the queue before retrying.</p></section>{data.records.map(item => <article key={item.service_id} className="rounded-xl border border-ink-200 bg-white p-5 space-y-3 break-words"><label className="flex gap-2 items-center"><input type="checkbox" disabled={busy || item.publication_status === 'published'} checked={Boolean(selection[item.service_id])} onChange={e => { setBulkConfirmed(false); setSelection(prev => { const next = { ...prev }; if (e.target.checked) next[item.service_id] = item; else delete next[item.service_id]; return next; }); }}/>Select for bulk publication</label><h2 className="text-xl font-semibold">{item.source.service_name} ({item.service_id})</h2><p>Status: {item.publication_status} · Version {item.version}</p><details><summary className="cursor-pointer font-semibold">Inspect all original fields</summary><dl className="space-y-3 mt-3">{Object.entries(item.source).map(([k,v]) => <div key={k}><dt className="font-semibold">{k.replaceAll('_',' ')}</dt><dd className="whitespace-pre-wrap">{v || 'Not recorded'}</dd></div>)}</dl></details><p className="text-sm">Verify source URLs independently; imported source text may contain notes rather than valid URLs. Publishing exposes the public fields.</p><label className="block">Review note (10–2000 characters)<textarea className={inputClass} minLength={10} maxLength={2000} value={notes[item.service_id] || ''} onChange={e => setNotes(prev => ({...prev, [item.service_id]:e.target.value}))}/></label><label className="flex items-start gap-2"><input type="checkbox" checked={checked[item.service_id] || false} onChange={e => setChecked(prev => ({...prev, [item.service_id]:e.target.checked}))}/>I checked all public fields and their sources.</label><div className="flex flex-wrap gap-3"><button disabled={busy} onClick={() => void review(item,'needs_review')} className="rounded border border-ink-300 px-3 py-2">Mark needs review</button><button disabled={busy} onClick={() => void review(item,'published')} className="rounded bg-brand-800 px-3 py-2 text-white">Publish</button></div></article>)}<nav aria-label="Review pages" className="flex gap-3"><button disabled={page === 1 || busy} onClick={() => setPage(p => p-1)} className="underline disabled:opacity-40">Previous</button><button disabled={page * data.pageSize >= data.total || busy} onClick={() => setPage(p => p+1)} className="underline disabled:opacity-40">Next</button></nav></>}</>}
  </main>;
}
