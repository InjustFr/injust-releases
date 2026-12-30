import { beforeEach, describe, expect, it } from 'vitest';
import { inSetup } from '../testing/inSetup';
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
