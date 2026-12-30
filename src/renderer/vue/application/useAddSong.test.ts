import { beforeEach, describe, expect, it } from 'vitest';
import { inSetup } from '../testing/inSetup';
import { useAddSong } from './useAddSong';
import { installApi } from './useApi';
import { useToast } from './useToast';

let sent: [string, unknown][] = [];
let refused: string | null = null;
let done = 0;

const release = {
    tracks: [
        { position: 2, song: { id: 'new' } },
        { position: 1, song: { id: 'old' } },
    ],
};

beforeEach(() => {
    sent = [];
    refused = null;
    done = 0;
    useToast().toasts.splice(0);
    installApi(
        {
            invoke: ((channel: string, request: unknown) => {
                sent.push([channel, request]);
                return Promise.resolve(
                    channel === refused
                        ? { ok: false, error: { type: 'refused', params: {}, violations: [] } }
                        : { ok: true, data: channel === 'create-song' ? { id: 'new' } : release },
                );
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function add(releaseId: string | null, capture = () => false): Promise<void> {
    const songs = await inSetup(useAddSong);
    await songs.add({ title: 'Song', releaseId, recording: '/a.wav' }, () => done++, capture);
}

const linked = ['link-files', { target: { type: 'song', id: 'new' }, paths: ['/a.wav'], kind: null }];

describe('useAddSong', () => {
    it('creates a song then links its recording', async () => {
        await add(null);
        expect(sent).toEqual([['create-song', { title: 'Song' }], linked]);
    });

    it('adds a new song to a release with one command and links the last track', async () => {
        await add('ep');
        expect(sent).toEqual([['add-new-song-to-release', { releaseId: 'ep', title: 'Song' }], linked]);
    });

    it('keeps the song and the dialog when its files cannot be linked', async () => {
        refused = 'link-files';
        await add(null);
        expect(sent.map(([channel]) => channel)).toEqual(['create-song', 'link-files']);
        expect(done).toBe(0);
        expect(useToast().toasts).toMatchObject([{ type: 'error', message: 'Refused' }]);
    });

    it('links nothing when the song is refused and leaves a field error to the field', async () => {
        refused = 'create-song';
        await add(null, () => true);
        expect(sent).toHaveLength(1);
        expect(done).toBe(0);
        expect(useToast().toasts).toHaveLength(0);
    });
});
