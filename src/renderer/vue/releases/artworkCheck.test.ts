import { describe, expect, it } from 'vitest';
import { artworkCheck } from './artworkCheck';

describe('artworkCheck', () => {
    it('accepts a square of at least 3000 × 3000 px for DistroKid', () => {
        expect(artworkCheck(3000, 3000)).toMatchObject({ verdict: 'ready', key: 'release.artwork.ready', ok: true });
        expect(artworkCheck(4000, 4000)?.ok).toBe(true);
    });

    it('asks for a bigger image when the square is smaller', () => {
        expect(artworkCheck(2999, 2999)).toMatchObject({ verdict: 'small', width: 2999, height: 2999, ok: false });
        expect(artworkCheck(1400, 1400)?.key).toBe('release.artwork.small');
    });

    it('refuses an image that is not square, whatever its size', () => {
        expect(artworkCheck(3000, 2000)).toMatchObject({ verdict: 'notSquare', ok: false });
        expect(artworkCheck(1000, 3000)?.verdict).toBe('notSquare');
    });

    it('says nothing before the image has a size', () => {
        expect(artworkCheck(0, 0)).toBeNull();
        expect(artworkCheck(Number.NaN, 3000)).toBeNull();
    });
});
