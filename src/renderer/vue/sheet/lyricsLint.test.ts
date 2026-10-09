import { describe, expect, it } from 'vitest';
import { lyricsChecks } from './lyricsLint';

describe('Lyrics checks under the song’s lyrics (U11 j)', () => {
    it('notes section labels, repeat marks, lowercase lines and singer names', () => {
        expect(lyricsChecks('[Chorus]\nI fall down x2\nand get up\nLouis: hey')).toEqual([
            { key: 'lyrics.sections', level: 'note', params: { line: '[Chorus]' } },
            { key: 'lyrics.repeats', level: 'note', params: { mark: 'x2' } },
            { key: 'lyrics.lowercase', level: 'note', params: { n: 1 } },
            { key: 'lyrics.speaker', level: 'note', params: {} },
        ]);
        expect(lyricsChecks('Refrain :\nTout va bien')).toEqual([{ key: 'lyrics.sections', level: 'note', params: { line: 'Refrain :' } }]);
        expect(lyricsChecks('All good\nStill good')).toEqual([]);
        expect(lyricsChecks(null)).toEqual([]);
    });
});
