import { describe, expect, it } from 'vitest';
import { postView } from '../../testing/fixtures';
import { postedNotTicked } from './posted';

describe('posted, not ticked', () => {
    it('lists each post once with its platforms in source order', () => {
        const lyric = postView({ key: 'r:2027-10-09', kind: 'lyric_clip' });
        const other = postView({ key: 'r:2027-10-11' });
        expect(
            postedNotTicked([
                { post: lyric, source: 'tiktok', day: '2027-10-09' },
                { post: other, source: 'instagram', day: '2027-10-11' },
                { post: lyric, source: 'instagram', day: '2027-10-09' },
                { post: lyric, source: 'tiktok', day: '2027-10-09' },
            ]),
        ).toEqual([
            { post: lyric, sources: ['instagram', 'tiktok'] },
            { post: other, sources: ['instagram'] },
        ]);
    });
});
