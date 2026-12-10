import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LiveVoice } from '@/components/assistant/LiveVoice';
import { renderWithProviders } from '@/test/testUtils';
import { currentSession } from '@/services/api/auth';

vi.mock('@/services/api/auth', async importOriginal => {
  const original = await importOriginal<typeof import('@/services/api/auth')>();
  return { ...original, currentSession: vi.fn().mockResolvedValue({ token: 'user-token' }) };
});

const track = { enabled: true, stop: vi.fn() };
const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
let peer: FakePeer;
class FakePeer {
  connectionState = 'new';
  localDescription: { sdp: string } | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ontrack = null;
  close = vi.fn();
  addTrack = vi.fn();
  constructor() { peer = this; }
  channel: { onmessage: ((event: { data: string }) => void) | null } = { onmessage: null };
  createDataChannel() { return this.channel; }
  async createOffer() { return { type: 'offer', sdp: 'v=0\r\noffer' }; }
  async setLocalDescription(offer: { sdp: string }) { this.localDescription = offer; }
  async setRemoteDescription() {}
}
const getUserMedia = vi.fn();

beforeEach(() => {
  track.enabled = true; vi.clearAllMocks();
  vi.mocked(currentSession).mockResolvedValue({ token: 'user-token' } as Awaited<ReturnType<typeof currentSession>>);
  getUserMedia.mockResolvedValue(stream);
  vi.stubGlobal('RTCPeerConnection', FakePeer);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('v=0\r\nanswer', { status: 200, headers: { 'content-type': 'application/sdp' } })));
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); delete (navigator as unknown as { mediaDevices?: unknown }).mediaDevices; });

describe('Live voice preview', () => {
  it('starts without a code, mutes the microphone and releases resources', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LiveVoice />);
    await user.click(screen.getByRole('button', { name: 'Start voice conversation' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith('/api/realtime-session', expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer user-token' }) }));
    await act(async () => { peer.connectionState = 'connected'; peer.onconnectionstatechange?.(); });
    expect(screen.getByText(/Connected. Speak naturally/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mute microphone' }));
    expect(track.enabled).toBe(false);
    await user.click(screen.getByRole('button', { name: 'End conversation' }));
    expect(track.stop).toHaveBeenCalled();
    expect(peer.close).toHaveBeenCalled();
    expect(screen.queryByLabelText('Voice preview access code')).not.toBeInTheDocument();
  });

  it('requires sign-in before asking for the microphone', async () => {
    vi.mocked(currentSession).mockResolvedValue(null);
    const user = userEvent.setup();
    renderWithProviders(<LiveVoice />);
    await user.click(screen.getByRole('button', { name: 'Start voice conversation' }));
    expect(await screen.findByText('Sign in before starting voice.')).toBeInTheDocument();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows bounded transcript events and lets the user clear them', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LiveVoice />);
    await user.click(screen.getByRole('button', { name: 'Start voice conversation' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await act(async () => {
      peer.channel.onmessage?.({ data: JSON.stringify({ type: 'input_audio_buffer.committed', item_id: 'u1' }) });
      peer.channel.onmessage?.({ data: JSON.stringify({ type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'Hello' }) });
      peer.channel.onmessage?.({ data: JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'Question' }) });
      peer.channel.onmessage?.({ data: JSON.stringify({ type: 'response.output_audio_transcript.done', item_id: 'a1', transcript: 'Hello there' }) });
    });
    expect(screen.getByText('Question')).toBeInTheDocument();
    expect(screen.getByText('Hello there')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear transcript' }));
    expect(screen.queryByText('Question')).not.toBeInTheDocument();
  });

  it('stops the microphone and explains when the backend is not configured', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: 'not_configured' }), { status: 503, headers: { 'content-type': 'application/json' } }));
    const user = userEvent.setup();
    renderWithProviders(<LiveVoice />);
    await user.click(screen.getByRole('button', { name: 'Start voice conversation' }));
    expect(await screen.findByText(/not configured on the server/i)).toBeInTheDocument();
    expect(track.stop).toHaveBeenCalled();
    expect(peer.close).toHaveBeenCalled();
  });

  it('releases a microphone granted after the user cancels connection', async () => {
    let grant: (value: typeof stream) => void = () => {};
    getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
    const user = userEvent.setup();
    renderWithProviders(<LiveVoice />);
    await user.click(screen.getByRole('button', { name: 'Start voice conversation' }));
    await user.click(screen.getByRole('button', { name: 'End conversation' }));
    await act(async () => { grant(stream); });
    expect(track.stop).toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
