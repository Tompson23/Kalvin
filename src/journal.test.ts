import { describe, expect, it } from 'vitest';
import { afterRemove, chunkCount, CHUNK, joinTranscript, matchesQuery, splitChunks } from './journal';
import { newEntry } from './store';

describe('jurnal', () => {
  it('caută fără diacritice și majuscule', () => {
    const e = newEntry({ title: 'Idee pentru ofertă', text: 'Să sun clienții mâine' });
    expect(matchesQuery(e, 'oferta')).toBe(true);
    expect(matchesQuery(e, 'MAINE')).toBe(true);
    expect(matchesQuery(e, 'sala')).toBe(false);
    expect(matchesQuery(e, '  ')).toBe(true);
  });
  it('ștergerea unei părți păstrează restul; dacă nu mai rămâne nimic, se șterge tot', () => {
    const audio = { duration: 12, mime: 'audio/webm', size: 1000 };
    const both = newEntry({ text: 'transcript', audio });
    expect(afterRemove(both, 'audio')).toMatchObject({ audio: null, text: 'transcript' });
    expect(afterRemove(both, 'text')).toMatchObject({ audio, text: '' });
    expect(afterRemove(newEntry({ audio }), 'audio')).toBeNull();
    expect(afterRemove(newEntry({ text: 'x', title: '' }), 'text')).toBeNull();
    expect(afterRemove(newEntry({ text: 'x', title: 'Titlu' }), 'text')).not.toBeNull();
  });
  it('lipește transcriptul în propoziții', () => {
    expect(joinTranscript(['azi am avut o zi bună', ' mâine sun la bancă'])).toBe('Azi am avut o zi bună mâine sun la bancă');
    expect(joinTranscript(['gata.', 'altă idee'])).toBe('Gata. Altă idee');
    expect(joinTranscript(['', '  '])).toBe('');
  });
  it('împarte audio în bucăți sub limita Firestore', () => {
    expect(CHUNK).toBeLessThan(1_000_000);
    expect(chunkCount(10)).toBe(1);
    expect(chunkCount(CHUNK * 2 + 1)).toBe(3);
    const parts = splitChunks(new Uint8Array(CHUNK + 5));
    expect(parts.map((p) => p.length)).toEqual([CHUNK, 5]);
  });
});
