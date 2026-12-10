import { useState } from 'react';
import { PageHeader } from '@/components/common/Feedback';
import { extractScamImageText } from '@/services/api/scamImage';

export default function DocumentTextPage() {
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function extract() {
    if (!file || !consent || busy) return;
    setBusy(true); setMessage(''); setText('');
    try {
      const output = await extractScamImageText(file);
      if (output) { setText(output); setMessage('Extraction finished. Check the text against the original image.'); }
      else setMessage('No text was detected. Try a clearer, well-lit image.');
    } catch { setMessage('Text extraction could not be completed. Try another image or browser.'); }
    finally { setBusy(false); }
  }
  return <div className="container-page py-8">
    <PageHeader eyebrow="Document tool" title="Extract text from an image" description="Read English and Urdu text from a document image on your device. This tool does not assess authenticity or provide legal advice." />
    <div className="mt-6 max-w-3xl space-y-4 rounded-xl border border-ink-200 bg-white p-5">
      <p className="text-sm text-ink-600">Choose a JPG, PNG or WebP image up to 10 MB. PDF files are not supported. Recognition files are downloaded when needed; your image is processed in your browser, not uploaded by this tool. Avoid sensitive documents on shared devices.</p>
      <label htmlFor="document-image" className="block text-sm font-semibold">Document image</label>
      <input id="document-image" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { const next = e.target.files?.[0] ?? null; setText(''); setMessage(''); if (next && (!['image/jpeg','image/png','image/webp'].includes(next.type) || next.size === 0 || next.size > 10 * 1024 * 1024)) { setFile(null); setMessage('Choose a non-empty JPG, PNG or WebP image up to 10 MB.'); } else setFile(next); }} />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I understand that recognition can make mistakes and will review the output.</label>
      <button type="button" disabled={!file || !consent || busy} onClick={() => void extract()} className="rounded-lg bg-brand-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Reading image…' : 'Extract text'}</button>
      <p role="status" className="text-sm text-ink-700">{message}</p>
      {text && <label className="block text-sm font-semibold">Extracted text — editable<textarea rows={12} dir="auto" className="mt-2 w-full rounded-lg border border-ink-300 p-3 font-normal" value={text} onChange={e => setText(e.target.value)} /></label>}
      <p className="text-sm text-ink-600">Recognition may omit or misread words, numbers and handwriting. No authenticity, completeness, eligibility or document validity check is performed.</p>
    </div>
  </div>;
}
