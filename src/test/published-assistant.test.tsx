import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/testUtils';
import { screen } from '@testing-library/react';
import { AssistantMessage } from '@/components/assistant/ChatMessage';
import type { AssistantAnswer } from '@/types/domain';

vi.mock('@/services/api/auth', () => ({
  currentSession: vi.fn(async () => ({ token: 'user-token' })),
  subscribeToSession: () => () => {},
}));
afterEach(() => vi.unstubAllGlobals());

describe('live assistant client', () => {
  it('sends the session and bounded conversation to the relative server endpoint', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({ start(controller) { controller.enqueue(encoder.encode(JSON.stringify({ type:'delta', delta:'Hel' }) + '\n' + JSON.stringify({ type:'done', answer:'Hello', recordsRetrieved:0, webSearched:false, citations:[] }) + '\n')); controller.close(); } });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, body: stream });
    vi.stubGlobal('fetch', fetchMock);
    const { askAssistant } = await import('@/services/api/publishedAssistant');
    const onProgress = vi.fn();
    const answer = await askAssistant({ question: 'Follow up', language: 'ur', history: [{role:'user', text:'First question'}], onProgress });
    expect(onProgress).toHaveBeenCalledWith('Hel');
    expect(fetchMock).toHaveBeenCalledWith('/api/assistant', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer user-token' }) }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).history[0].text).toBe('First question');
    expect(answer.webSearched).toBe(false);
  });
  it('renders a validated citation inline and states when search was used', () => {
    const answer: AssistantAnswer = { id:'one', answer:'News update', language:'en', intent:'general_civic', sources:[], noReliableRecord:false, retrievedRecordCount:0, generatedBy:'api', createdAt:'2026-01-01', webSearched:true, webCitations:[{url:'https://example.org/news', title:'News', start:0, end:4}] };
    renderWithProviders(<AssistantMessage role="assistant" text={answer.answer} answer={answer} />);
    expect(screen.getAllByRole('link', {name:'News'}).every(link => link.getAttribute('href') === 'https://example.org/news')).toBe(true);
    expect(screen.getByText('Web search was used.')).toBeInTheDocument();
  });
});
