import { beforeEach, describe, expect, it } from 'vitest';
import { deferred, fakeBridge, Refusal } from '../testing/fakeBridge';
import { songDetail } from '../testing/fixtures';
import { heldSongs } from '../testing/heldSongs';
import { inSetup } from '../testing/inSetup';
import { useSheetActions } from './useSheetActions';
import { useSheetDialogs } from './useSheetDialogs';
import { useToast } from './useToast';

const dialogs = useSheetDialogs();

async function reading() {
    const bridge = heldSongs();
    const actions = await inSetup(useSheetActions);
    dialogs.releaseInfo('slow');
    const target = dialogs.state.info;
    if (target === null) {
        throw new Error('No release info dialog.');
    }
    return { bridge, read: actions.readInfoSong(target) };
}

beforeEach(() => {
    useToast().toasts.splice(0);
    dialogs.state.info = null;
});

describe('readInfoSong', () => {
    it('leaves a dialog opened since open when a late read fails', async () => {
        const { bridge, read } = await reading();
        dialogs.releaseInfo('other', 'isrc');
        await bridge.refuse('slow');
        expect(await read).toBeNull();
        expect(dialogs.state.info).toEqual({ songId: 'other', field: 'isrc' });
        expect(useToast().toasts).toHaveLength(1);
    });

    it('closes the dialog whose read failed', async () => {
        const { bridge, read } = await reading();
        await bridge.refuse('slow');
        expect(await read).toBeNull();
        expect(dialogs.state.info).toBeNull();
        expect(useToast().toasts).toHaveLength(1);
    });
});

describe('saveReleaseInfo', () => {
    async function saving(answer: unknown) {
        const slow = deferred();
        fakeBridge({ 'edit-song-metadata': () => slow.promise });
        const actions = await inSetup(useSheetActions);
        dialogs.releaseInfo('song');
        const calls = { done: 0, captured: 0 };
        const saved = actions.saveReleaseInfo(
            songDetail({ id: 'song' }),
            { songId: 'song' } as never,
            () => {
                calls.done += 1;
            },
            () => {
                calls.captured += 1;
                return true;
            },
        );
        const finish = async () => {
            slow.resolve(answer);
            await saved;
        };
        return { calls, finish };
    }
    const types = () => useToast().toasts.map((toast) => toast.type);
    const refusal = new Refusal('song.duplicate_iswc');

    it.each([
        { answer: null, shown: 'success' },
        { answer: refusal, shown: 'error' },
    ])('leaves a dialog opened since alone and shows a $shown message', async ({ answer, shown }) => {
        const { calls, finish } = await saving(answer);
        dialogs.releaseInfo('song');
        await finish();
        expect(calls).toEqual({ done: 0, captured: 0 });
        expect(types()).toEqual([shown]);
    });

    it('shows a save refused once its dialog is closed', async () => {
        const { calls, finish } = await saving(refusal);
        dialogs.state.info = null;
        await finish();
        expect(calls.captured).toBe(0);
        expect(types()).toEqual(['error']);
    });

    it('keeps the refusal in the dialog still open', async () => {
        const { calls, finish } = await saving(refusal);
        await finish();
        expect(calls).toEqual({ done: 0, captured: 1 });
        expect(types()).toEqual([]);
    });
});
