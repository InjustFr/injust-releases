import { beforeEach, describe, expect, it } from 'vitest';
import { ref } from 'vue';
import type { ReleaseDetailView, TrackView } from '../../../contract/views';
import { inSetup } from '../testing/inSetup';
import { installApi } from './useApi';
import { useReleaseTracks } from './useReleaseTracks';
import { useToast } from './useToast';

const track = { position: 3, single: null, song: { id: 'song', title: 'She Needs Help' } } as unknown as TrackView;
const release = { id: 'ep', title: 'Untitled EP', deliveredToDistributor: false } as unknown as ReleaseDetailView;

let sent: [string, unknown][] = [];
let refused = false;

beforeEach(() => {
    sent = [];
    refused = false;
    useToast().toasts.splice(0);
    installApi(
        {
            invoke: ((channel: string, request: unknown) => {
                sent.push([channel, request]);
                return Promise.resolve(
                    refused ? { ok: false, error: { type: 'track.gone', params: {}, violations: [] } } : { ok: true, data: release },
                );
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function removeThenUndo(refuseUndo: boolean): Promise<void> {
    const tracks = await inSetup(() => useReleaseTracks(ref(release)));
    await tracks.removeTrack(track);
    sent = [];
    refused = refuseUndo;
    await useToast().toasts[0]?.action?.run();
}

describe('useReleaseTracks', () => {
    it('undoes a removed track with one command at its position', async () => {
        await removeThenUndo(false);
        expect(sent).toEqual([['add-track', { releaseId: 'ep', songId: 'song', position: 3 }]]);
    });

    it('shows the error of a refused undo and sends nothing else', async () => {
        await removeThenUndo(true);
        expect(sent).toHaveLength(1);
        expect(useToast().toasts.at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });
});
