import { beforeEach, describe, expect, it } from 'vitest';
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
