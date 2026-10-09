import { describe, expect, it } from 'vitest';
import { GENRE_SUGGESTIONS, genreOptions } from './genres';

describe('Genre suggestions (U2)', () => {
    it('suggests the list and keeps a genre typed before', () => {
        expect(genreOptions([null, null]).map((option) => option.value)).toEqual([...GENRE_SUGGESTIONS]);
        expect(genreOptions(['Shoegaze', 'rock']).map((option) => option.value)).toEqual([...GENRE_SUGGESTIONS, 'Shoegaze']);
    });
});
