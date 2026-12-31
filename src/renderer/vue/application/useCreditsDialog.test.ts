import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { songDetail } from '../testing/fixtures';
import { deferred, fakeBridge, Refusal } from '../testing/fakeBridge';
import { heldSongs } from '../testing/heldSongs';
import { inSetup } from '../testing/inSetup';
import { mounted } from '../testing/mounted';
import { installApi } from './useApi';
import { useCreditsDialog } from './useCreditsDialog';
import { useSheetDialogs } from './useSheetDialogs';
import { useToast } from './useToast';

const song = { id: 'song', title: 'Song', credits: { writers: [], credits: [] }, metadata: { instrumental: false } };

let refusal = '';

beforeEach(() => {
    useToast().toasts.splice(0);
    useSheetDialogs().state.credits = { songId: 'song' };
    installApi(
        {
            invoke: ((channel: string) =>
                Promise.resolve(
                    channel === 'set-song-credits'
                        ? { ok: false, error: { type: refusal, params: {}, violations: [] } }
                        : { ok: true, data: channel === 'show-song' ? song : { contributors: [], songs: [], artist: {} } },
                )) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function refusedSave(type: string) {
    refusal = type;
    const dialog = await inSetup(useCreditsDialog);
    await new Promise((resolve) => setTimeout(resolve));
    await dialog.save();
    return dialog;
}

describe('useCreditsDialog', () => {
    it('shows wrong shares beside the shares and keeps the dialog open', async () => {
        const dialog = await refusedSave('credits.shares_not_100');
        expect(dialog.sharesError.value).toBe('Refused');
        expect(dialog.error.value).toBeNull();
        expect(dialog.open.value).toBe(true);
        expect(useToast().toasts).toHaveLength(0);
    });

    it('shows any other refusal below', async () => {
        const dialog = await refusedSave('credits.other');
        expect(dialog.error.value).toBe('Refused');
        expect(dialog.sharesError.value).toBeNull();
        expect(useToast().toasts).toHaveLength(0);
    });
});

describe('useCreditsDialog, late answers', () => {
    const dialogs = useSheetDialogs();
    const credited = songDetail({
        id: 'picked',
        credits: { writers: [{ contributor: { id: 'w' }, lyrics: true, music: true, shareBp: 10000 }], credits: [] } as never,
    });

    async function opened(songId: string) {
        dialogs.state.credits = null;
        const bridge = heldSongs();
        const dialog = mounted(useCreditsDialog);
        dialogs.credits(songId);
        await nextTick();
        return { bridge, dialog };
    }

    async function reopen(songId: string): Promise<void> {
        dialogs.state.credits = null;
        await nextTick();
        dialogs.credits(songId);
        await nextTick();
    }

    it('leaves a dialog opened since open when a late read fails', async () => {
        const { bridge, dialog } = await opened('slow');
        await reopen('other');
        await bridge.answer('other', songDetail({ id: 'other' }));
        await bridge.refuse('slow');
        expect(dialog.open.value).toBe(true);
        expect(dialog.song.value?.id).toBe('other');
        expect(useToast().toasts).toHaveLength(1);
    });

    it('closes the dialog whose read failed', async () => {
        const { bridge } = await opened('slow');
        await bridge.refuse('slow');
        expect(dialogs.state.credits).toBeNull();
        expect(useToast().toasts).toHaveLength(1);
    });

    it.each([
        ['credits', credited],
        ['no credits', songDetail({ id: 'picked' })],
    ])('ignores a late "same as" answer with %s', async (_, picked) => {
        const { bridge, dialog } = await opened('song');
        await bridge.answer('song', songDetail({ id: 'song' }));
        dialog.sameAs.value = 'picked';
        await nextTick();
        await reopen('other');
        await bridge.answer('other', songDetail({ id: 'other' }));
        dialog.setShares.value = false;
        await bridge.answer('picked', picked);
        expect(dialog.writers.value).toEqual([]);
        expect(dialog.credits.value).toEqual([]);
        expect(dialog.setShares.value).toBe(false);
        expect(dialog.notice.value).toBeNull();
    });

    it('fills the dialog where "same as" was picked', async () => {
        const { bridge, dialog } = await opened('song');
        await bridge.answer('song', songDetail({ id: 'song' }));
        dialog.sameAs.value = 'picked';
        await nextTick();
        await bridge.answer('picked', credited);
        expect(dialog.writers.value).toHaveLength(1);
        expect(dialog.setShares.value).toBe(true);
        expect(dialog.notice.value).not.toBeNull();
    });
});

describe('useCreditsDialog, late saves', () => {
    const dialogs = useSheetDialogs();
    const toasts = () => useToast().toasts;

    async function saving() {
        dialogs.state.credits = null;
        const saves: ReturnType<typeof deferred>[] = [];
        const bridge = fakeBridge({
            'show-song': (request) => songDetail({ id: (request as { id: string }).id }),
            'list-contributors': () => ({ contributors: [] }),
            'list-songs': () => ({ songs: [] }),
            'show-settings': () => ({ artist: {} }),
            'set-song-credits': () => {
                const save = deferred();
                saves.push(save);
                return save.promise;
            },
        });
        const dialog = mounted(useCreditsDialog);
        const show = async (songId: string) => {
            dialogs.state.credits = null;
            await nextTick();
            dialogs.credits(songId);
            await settle();
        };
        await show('first');
        const first = dialog.save();
        return { bridge, dialog, saves, show, first };
    }

    const settle = () => new Promise((resolve) => setTimeout(resolve));

    it.each([null, new Refusal('credits.shares_not_100')])('leaves a dialog opened since as typed', async (late) => {
        const { dialog, saves, show, first } = await saving();
        await show('other');
        dialog.setShares.value = false;
        saves[0]?.resolve(late);
        await first;
        expect([dialog.open.value, dialog.setShares.value]).toEqual([true, false]);
        expect([dialog.error.value, dialog.sharesError.value]).toEqual([null, null]);
        expect(toasts().map((toast) => toast.type)).toEqual([late === null ? 'success' : 'error']);
    });

    it('shows a save refused once its dialog is closed', async () => {
        const { saves, first } = await saving();
        dialogs.state.credits = null;
        saves[0]?.resolve(new Refusal('credits.other'));
        await first;
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('saves the dialog opened since, and stays busy when the earlier answer arrives', async () => {
        const { bridge, dialog, saves, show, first } = await saving();
        await show('other');
        expect(dialog.saving.value).toBe(false);
        const second = dialog.save();
        saves[0]?.resolve(null);
        await first;
        expect(dialog.saving.value).toBe(true);
        expect(bridge.of('set-song-credits')).toHaveLength(2);
        saves[1]?.resolve(null);
        await second;
        expect(dialogs.state.credits).toBeNull();
    });
});
