import { useEffect, useState } from 'react';
import { Mic, Pause, Play } from 'lucide-react';
import { SaharaOrb } from '@/components/brand/SaharaOrb';
import { useLanguage } from '@/contexts/LanguageContext';

/** A scripted illustration, never a provider request or a microphone recording. */
export function ConversationPreview() {
  const { t } = useLanguage();
  const messages = [t('preview.userQuestion'), t('preview.assistantQuestion'), t('preview.userLocation'), t('preview.assistantReply')];
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReduced(media.matches); if (media.matches) setPlaying(false); };
    update(); media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  useEffect(() => {
    if (!playing || reduced) return;
    const timer = window.setInterval(() => setTick(current => (current + 1) % 145), 160);
    return () => window.clearInterval(timer);
  }, [playing, reduced]);
  const stage = Math.min(3, Math.floor(tick / 32));
  return <section className="relative panel-night overflow-hidden" aria-labelledby="conversation-preview-title">
    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
      <div className="flex items-center gap-2.5"><SaharaOrb size={30} /><div><h2 id="conversation-preview-title" className="text-sm font-semibold text-white">Sahara AI – مدد</h2><p className="text-xs text-sand-200">{t('preview.label')}</p></div></div>
      <button type="button" className="rounded-lg border border-white/25 px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={() => { if (reduced) return; setPlaying(p => !p); }} disabled={reduced} aria-label={playing ? t('preview.pause') : t('preview.play')}>
        {playing ? <Pause className="inline size-3.5" aria-hidden="true" /> : <Play className="inline size-3.5" aria-hidden="true" />} <span>{playing ? t('preview.pause') : t('preview.play')}</span>
      </button>
    </div>
    <p className="px-4 pt-3 text-xs text-sand-200" dir="auto">{t('preview.notice')}</p>
    <div className="sr-only"><p>{t('preview.transcript')}</p><ol>{messages.map((message, i) => <li key={i}>{i % 2 ? 'Sahara AI' : t('preview.user')}: {message}</li>)}</ol></div>
    <div aria-hidden="true" className="min-h-[19rem] space-y-2 px-4 py-4 text-sm text-white">
      {messages.map((message, i) => {
        const visible = reduced || i < stage || i === stage;
        const text = reduced || i < stage ? message : message.slice(0, Math.max(0, (tick % 32) * 3));
        return <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[90%] rounded-2xl px-3 py-2 break-words ${i % 2 === 0 ? 'bg-emerald-700 text-white' : 'bg-white/10 text-sand-50'} ${visible ? '' : 'invisible'}`}><span className="mb-1 block text-[0.65rem] font-semibold opacity-70">{i % 2 ? 'Sahara AI' : t('preview.user')}</span><span dir="auto">{visible ? text : '\u00a0'}</span>{visible && !reduced && i === stage && text.length < message.length && <span className="animate-pulse"> ▍</span>}</div></div>;
      })}
    </div>
    <div className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-xs text-sand-200"><Mic className="size-4" aria-hidden="true" /><span aria-hidden="true" className="tracking-[0.2em]">▂▅▃▆▃▅▂</span><span dir="auto">{t('preview.voiceNote')}</span></div>
  </section>;
}
