export type VoiceTurn = { id: string; role: 'user' | 'assistant'; text: string };

/** Provider events are untrusted input. Bound both the number and size of turns. */
export function updateVoiceTranscript(turns: VoiceTurn[], event: unknown): VoiceTurn[] {
  if (!event || typeof event !== 'object') return turns;
  const e = event as Record<string, unknown>;
  if (typeof e.item_id !== 'string' || !e.item_id || e.item_id.length > 200) return turns;
  let role: VoiceTurn['role']; let text: string; let append = false;
  if (e.type === 'input_audio_buffer.committed') { role = 'user'; text = ''; }
  else if (e.type === 'conversation.item.input_audio_transcription.completed' && typeof e.transcript === 'string') { role = 'user'; text = e.transcript; }
  else if (e.type === 'response.output_audio_transcript.delta' && typeof e.delta === 'string') { role = 'assistant'; text = e.delta; append = true; }
  else if (e.type === 'response.output_audio_transcript.done' && typeof e.transcript === 'string') { role = 'assistant'; text = e.transcript; }
  else return turns;
  const index = turns.findIndex(turn => turn.id === e.item_id && turn.role === role);
  if (index >= 0 && e.type === 'input_audio_buffer.committed') return turns;
  const existing = index < 0 ? '' : turns[index].text;
  const updated: VoiceTurn = { id: e.item_id, role, text: (append ? existing + text : text).slice(0, 4000) };
  if (index < 0) return [...turns, updated].slice(-100);
  return turns.map((turn, i) => i === index ? updated : turn);
}
