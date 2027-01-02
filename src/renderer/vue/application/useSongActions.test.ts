import { beforeEach, describe, expect, it } from 'vitest';
import type { ReleaseRefView } from '../../../contract/views';
import { fakeBridge } from '../testing/fakeBridge';
import { songDetail, songSummary } from '../testing/fixtures';
import { inSetup } from '../testing/inSetup';
import { isAction } from '../domain/ui/menu';
import { useSongActions } from './useSongActions';
import { useToast } from './useToast';

beforeEach(() => {
    useToast().toasts.splice(0);
});

describe('make a single', () => {
    const release = (type: 'ep' | 'single') => ({ id: type, title: type, type }) as ReleaseRefView;

    it('is offered only while the song is on no single', async () => {
        fakeBridge({});
        const actions = await inSetup(useSongActions);
        const offered = (releases: ReleaseRefView[]) =>
            actions
                .singleMenu(songSummary({ releases }))
                .filter(isAction)
                .map((entry) => entry.id);
        expect(offered([])).toEqual(['make-single']);
        expect(offered([release('ep')])).toEqual(['make-single']);
        expect(offered([release('ep'), release('single')])).toEqual([]);
    });
});

describe('song opinions', () => {
    it('offers every other value, and a clear entry once set', async () => {
        fakeBridge({});
        const actions = await inSetup(useSongActions);
        const ids = actions
            .opinionMenu(songSummary({ take: 'like' }))
            .filter(isAction)
            .map((entry) => entry.id);
        expect(ids).toEqual([
            'take-unsure',
            'take-dislike',
            'take-clear',
            'closeness-rough',
            'closeness-getting-there',
            'closeness-nearly-there',
        ]);
    });

    it('saves one field, and Undo puts its previous value back, empty included, with no second Undo', async () => {
        const sent: unknown[] = [];
        fakeBridge({
            'choose-song-take': (request: unknown) => {
                sent.push(request);
                return songDetail();
            },
        });
        const actions = await inSetup(useSongActions);
        await actions.choose(songDetail(), null, { field: 'take', value: null });
        expect(sent).toEqual([]);
        await actions.choose(songDetail(), null, { field: 'take', value: 'like' });
        await useToast().toasts[0]?.action?.run();
        expect(sent).toEqual([
            { songId: 'song', take: 'like' },
            { songId: 'song', take: null },
        ]);
        expect(useToast().toasts).toHaveLength(1);
    });
});
