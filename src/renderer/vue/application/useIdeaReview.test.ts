import { beforeEach, describe, expect, it } from 'vitest';
import { effectScope, ref } from 'vue';
import { installApi, useApi } from './useApi';
import { inSetup } from '../testing/inSetup';
import { useIdeaReview } from './useIdeaReview';
import { useSongActions } from './useSongActions';

const songs = [
    { id: 'a', state: 'idea', take: null, createdAt: '2026-10-02' },
    { id: 'b', state: 'idea', take: null, createdAt: '2026-10-01' },
];

beforeEach(() => {
    installApi(
        {
            invoke: ((channel: string, request: { id: string }) =>
                Promise.resolve({
                    ok: true,
                    data: channel === 'list-songs' ? { songs } : { id: request.id, title: request.id, masters: [], files: [], stages: [] },
                })) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

describe('useIdeaReview', () => {
    it('stays on the idea while its note is refused, then moves on, up to the end and back', async () => {
        let saved = false;
        const review = await inSetup(() => useIdeaReview(() => Promise.resolve(saved)));
        await review.open();

        await review.next();
        expect(review.index.value).toBe(0);

        saved = true;
        await Promise.all([review.next(), review.next(), review.next()]);
        expect(review.atEnd.value).toBe(true);

        await review.previous();
        expect(review.index.value).toBe(1);
    });

    it('stops following its idea once it is closed, even when followed after setup', async () => {
        const scope = effectScope();
        const actions = await inSetup(() => scope.run(useSongActions));

        actions?.followSong('a', ref(null));
        expect(useApi().followedKeys()).toHaveLength(1);

        scope.stop();
        expect(useApi().followedKeys()).toEqual([]);
    });
});
