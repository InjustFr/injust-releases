import { describe, expect, it } from 'vitest';
import { checklist } from './checklist';

describe('every post checklist (E1–E9)', () => {
    it('lists nine checks, E2 built from the platforms', () => {
        expect(checklist(['instagram', 'tiktok', 'youtube_shorts'])).toHaveLength(9);
        expect(checklist(['instagram', 'tiktok', 'youtube_shorts'])[1]).toEqual({
            key: 'publishing.check.e2',
            first: 'instagram',
            others: ['tiktok', 'youtube_shorts'],
        });
        expect(checklist(['tiktok', 'instagram'])[1]).toEqual({ key: 'publishing.check.e2', first: 'tiktok', others: ['instagram'] });
        expect(checklist(['youtube_shorts'])[1]).toEqual({ key: 'publishing.check.e2One', first: 'youtube_shorts' });
    });
});
