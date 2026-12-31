import { describe, expect, it } from 'vitest';
import { SameGenres } from '../../../../src/main/Catalog/Domain/Exception/SameGenres';
import { SubgenreWithoutGenre } from '../../../../src/main/Catalog/Domain/Exception/SubgenreWithoutGenre';
import { ReleaseGenres } from '../../../../src/main/Catalog/Domain/ReleaseGenres';
import { ArtistIdentity } from '../../../../src/main/Preferences/Domain/ArtistIdentity';

describe('U2 release genres', () => {
    it('trims, collapses spaces and keeps at most 40 characters', () => {
        const genres = ReleaseGenres.of('  Alternative   Rock ', 'Pop'.padEnd(50, 'x'));
        expect(genres.primary).toBe('Alternative Rock');
        expect(genres.secondary).toHaveLength(40);
    });

    it('refuses a secondary genre without a primary one', () => {
        expect(() => ReleaseGenres.of(null, 'Pop')).toThrow(SubgenreWithoutGenre);
        expect(() => ReleaseGenres.of(' ', 'Pop')).toThrow(SubgenreWithoutGenre);
    });

    it('refuses the same genre twice, ignoring case', () => {
        expect(() => ReleaseGenres.of('Rock', 'ROCK')).toThrow(SameGenres);
        expect(ReleaseGenres.of('Rock', null)).toEqual(ReleaseGenres.restore('Rock', null));
    });
});

describe('U1 artist identity', () => {
    it('is empty on a new install, trims and clears empty names', () => {
        expect(ArtistIdentity.none()).toEqual(ArtistIdentity.of(null, null));
        const identity = ArtistIdentity.of('  injust ', '  ');
        expect([identity.name, identity.label]).toEqual(['injust', null]);
        expect(ArtistIdentity.of('x'.repeat(130), null).name).toHaveLength(120);
    });
});
