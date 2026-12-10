import { describe, expect, it } from 'vitest';
import { updateVoiceTranscript, type VoiceTurn } from '@/components/assistant/voiceTranscript';

describe('voice transcript event handling', () => {
  it('merges deltas, replaces with final text and tolerates out-of-order transcription', () => {
    let turns: VoiceTurn[] = [];
    turns = updateVoiceTranscript(turns, { type: 'input_audio_buffer.committed', item_id: 'u1' });
    turns = updateVoiceTranscript(turns, { type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: 'Hi' });
    turns = updateVoiceTranscript(turns, { type: 'response.output_audio_transcript.delta', item_id: 'a1', delta: ' there' });
    turns = updateVoiceTranscript(turns, { type: 'conversation.item.input_audio_transcription.completed', item_id: 'u1', transcript: 'Hello' });
    turns = updateVoiceTranscript(turns, { type: 'input_audio_buffer.committed', item_id: 'u1' });
    turns = updateVoiceTranscript(turns, { type: 'response.output_audio_transcript.done', item_id: 'a1', transcript: 'Hi there!' });
    expect(turns).toEqual([{ id: 'u1', role: 'user', text: 'Hello' }, { id: 'a1', role: 'assistant', text: 'Hi there!' }]);
  });
  it('ignores invalid events and bounds memory', () => {
    let turns: VoiceTurn[] = [];
    expect(updateVoiceTranscript(turns, { type: 'response.output_audio_transcript.delta', item_id: {}, delta: 'bad' })).toEqual([]);
    for (let i = 0; i < 105; i++) turns = updateVoiceTranscript(turns, { type: 'response.output_audio_transcript.done', item_id: String(i), transcript: 'x'.repeat(5000) });
    expect(turns).toHaveLength(100);
    expect(turns[0].id).toBe('5');
    expect(turns[0].text).toHaveLength(4000);
  });
});
