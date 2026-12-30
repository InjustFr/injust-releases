import { describe, expect, it } from 'vitest';
import { postView } from '../../testing/fixtures';
import { initialShoot, shootCounts, toCut } from './shoot';

describe('shoots (V14)', () => {
    const videos = [
        postView({ key: 'r:2027-07-01', status: 'done' }),
        postView({ key: 'r:2027-07-03', status: 'todo' }),
        postView({ key: 'r:2027-07-05', status: 'in_progress' }),
        postView({ key: 'r:2027-07-07', status: 'todo' }),
    ];

    it('ticks the first videos of the batch size, and counts the ticked ones posted and still to cut', () => {
        const ticked = initialShoot(videos, 3);
        expect([...ticked]).toEqual(['r:2027-07-01', 'r:2027-07-03', 'r:2027-07-05']);
        expect(shootCounts(videos, ticked)).toEqual({ n: 3, posted: 1, toCut: 2 });
        expect(shootCounts(videos, new Set())).toEqual({ n: 0, posted: 0, toCut: 0 });
    });

    it('lists the open videos shot and not cut, missed ones first, posting steps included', () => {
        const missed = postView({ key: 'r:2027-06-29', progress: 'shot', missed: true });
        const shot = postView({ key: 'r:2027-07-03', progress: 'shot' });
        const view = {
            missed: [missed],
            posts: [
                shot,
                postView({ key: 'r:2027-07-05', progress: 'cut' }),
                postView({ key: 'r:2027-07-07', progress: 'shot', status: 'done' }),
                postView({ key: 'r:2027-07-09', progress: 'unshot' }),
                postView({ key: 's:step', progress: 'shot', step: { id: 'step', templateKey: 'cover_reveal', releaseId: 'r' } }),
            ],
        };
        expect(toCut(view).map((post) => post.key)).toEqual(['r:2027-06-29', 'r:2027-07-03', 's:step']);
    });
});
