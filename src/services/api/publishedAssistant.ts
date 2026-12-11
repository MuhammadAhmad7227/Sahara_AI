import { currentSession } from '@/services/api/auth';
import type { AssistantAnswer, AssistantAskRequest } from '@/types/domain';

function providerError(code?: string): string {
  if (code === 'app_rate_limit') return 'Sahara AI is receiving too many requests. Please wait a minute and try again.';
  if (code === 'provider_billing') return 'The AI provider reports an account quota or billing issue. Please contact the site administrator.';
  if (code === 'provider_rate_limit') return 'The AI provider is temporarily limiting requests. Please try again later.';
  return 'The AI provider could not accept this request. Please try again or contact the site administrator.';
}

type HistoryTurn = { role: 'user' | 'assistant'; text: string };

/** Server validates the Supabase token, validates the caller and calls providers. */
export async function askAssistant(request: AssistantAskRequest & { history?: HistoryTurn[]; onProgress?: (text: string) => void }): Promise<AssistantAnswer> {
  const session = await currentSession();
  if (!session?.token) throw new Error('Please log in to use the assistant.');
  let response: Response;
  try {
    response = await fetch('/api/assistant', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ question: request.question, language: request.language, history: request.history ?? [], stream: true }),
    });
  } catch { throw new Error('Unable to connect. Please check your connection and try again.'); }
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please log in to use the assistant.');
    if (response.status === 429) { const body = await response.json().catch(() => null) as { error?: string } | null; throw new Error(providerError(body?.error)); }
    if (response.status === 503) throw new Error('The assistant is not configured yet. Please try again later.');
    throw new Error('The assistant could not answer. Please try again later.');
  }
  if (!response.body) throw new Error('The assistant response was interrupted. Please try again.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', partial = '', data: unknown = null;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      if (buffer.length > 2_000_000) throw new Error('The assistant response was too large.');
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 1);
        if (!line.trim()) continue;
        const event: { type: string; delta?: string; error?: string } = JSON.parse(line);
        if (event.type === 'delta' && typeof event.delta === 'string') {
          partial += event.delta;
          if (partial.length > 20000) throw new Error('The assistant response was too large.');
          request.onProgress?.(partial);
        } else if (event.type === 'reset') { partial = ''; request.onProgress?.(''); }
        else if (event.type === 'done') data = event;
        else if (event.type === 'error') throw new Error(event.error?.startsWith('provider_') ? providerError(event.error) : 'The assistant could not answer. Please try again later.');
      }
      if (done) break;
    }
  } finally { reader.releaseLock(); }
  if (!data || typeof data !== 'object' || typeof (data as { answer?: unknown }).answer !== 'string') throw new Error('The assistant returned an invalid response.');
  const result = data as { answer: string; citations?: { url: string; title: string; start: number; end: number }[]; webSearched?: boolean; recordsRetrieved?: number; researchRecords?: { id: string; name: string }[] };
  return { id: crypto.randomUUID(), answer: result.answer, language: request.language, intent: 'general_civic', sources: [], noReliableRecord: false, retrievedRecordCount: result.recordsRetrieved ?? 0, generatedBy: 'api', createdAt: new Date().toISOString(), webCitations: result.citations ?? [], researchRecords: result.researchRecords ?? [], webSearched: result.webSearched === true, disclaimer: 'AI can make mistakes. Research and source claims are not guaranteed; confirm important details with the responsible office.' };
}
