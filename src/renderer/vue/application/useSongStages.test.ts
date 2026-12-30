import { beforeEach, describe, expect, it } from 'vitest';
import { ref } from 'vue';
import type { SongDetailView, StageView } from '../../../contract/views';
import { inSetup } from '../testing/inSetup';
import { installApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useSongStages } from './useSongStages';
import { useToast } from './useToast';

const stage = { id: 'st', key: null, title: 'Solo', position: 4, status: 'done', notes: 'n', files: [] } as unknown as StageView;
const song = { id: 'song', stages: [stage] } as unknown as SongDetailView;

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
                    refused ? { ok: false, error: { type: 'stage.gone', params: {}, violations: [] } } : { ok: true, data: song },
                );
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function removeThenUndo(refuseUndo: boolean): Promise<void> {
    const stages = await inSetup(() => useSongStages(ref(song), ref(null), new Map()));
    const removed = stages.removeStage(stage);
    useConfirm().settle(true);
    await removed;
    sent = [];
    refused = refuseUndo;
    await useToast().toasts[0]?.action?.run();
}

describe('useSongStages', () => {
    it('undoes a removed stage with one command', async () => {
        await removeThenUndo(false);
        expect(sent).toEqual([['add-stage', { songId: 'song', title: 'Solo', position: 4, status: 'done', notes: 'n' }]]);
    });

    it('shows the error of a refused undo and sends nothing else', async () => {
        await removeThenUndo(true);
        expect(sent).toHaveLength(1);
        expect(useToast().toasts.at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });
});
