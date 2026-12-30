import { beforeEach, describe, expect, it } from 'vitest';
import { inSetup } from '../testing/inSetup';
import { installApi } from './useApi';
import { isFreshSong, useImportWizard } from './useImportWizard';
import { useImportSteps } from './useImportSteps';
import { useToast } from './useToast';

const candidate = { name: 'New song', title: 'New song', path: '/music/New song', classification: 'song', selectedByDefault: true };
const done = { songIds: ['song'], linkIds: ['link'], created: 1, matched: 0, variants: 0, linksAdded: 1, alreadyImported: 0 };

let sent: [string, unknown][] = [];
let refused = new Set<string>();
let picked: { canceled: boolean; paths: string[] } = { canceled: true, paths: [] };
let roots: unknown[] = [];
let imported: unknown = done;

beforeEach(() => {
    sent = [];
    refused = new Set();
    picked = { canceled: true, paths: [] };
    roots = [];
    imported = done;
    useToast().toasts.splice(0);
    installApi(
        {
            invoke: ((channel: string, request: { folder?: string }) => {
                sent.push([channel, request]);
                if (refused.has(channel)) {
                    return Promise.resolve({ ok: false, error: { type: 'import.gone', params: {}, violations: [] } });
                }
                const data: Record<string, unknown> = {
                    'show-library': { roots },
                    'preview-song-folder-import': { folder: request.folder, candidates: [candidate] },
                    'choose-paths': picked,
                    'import-song-folders': imported,
                };
                return Promise.resolve({ ok: true, data: data[channel] ?? null });
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function opened(folder: string | null = '/music') {
    useImportWizard().open(folder);
    const steps = await inSetup(() => useImportSteps());
    await steps.start();
    return steps;
}

const channels = (name: string): number => sent.filter(([channel]) => channel === name).length;

describe('useImportSteps', () => {
    it('waits on a folder when it has none', async () => {
        const steps = await opened(null);
        expect(steps.phase.value).toBe('choose');
        expect(channels('preview-song-folder-import')).toBe(0);
    });

    it('scans the folder it was given and selects by default', async () => {
        const steps = await opened();
        expect(steps.phase.value).toBe('preview');
        expect(steps.chosen.value).toEqual(['New song']);
    });

    it('scans the default root when it was given no folder', async () => {
        roots = [{ id: 'root', name: 'Music', path: '/home/Music', exists: true }];
        const steps = await opened(null);
        expect(steps.phase.value).toBe('preview');
        expect(sent.at(-1)).toEqual(['preview-song-folder-import', { folder: '/home/Music' }]);
    });

    it('offers no undo when nothing was created or linked', async () => {
        imported = { ...done, songIds: [], linkIds: [], created: 0, linksAdded: 0 };
        const steps = await opened();
        await steps.submit();
        expect(useToast().toasts.at(-1)?.action).toBeNull();
    });

    it('shows the message of a failed scan', async () => {
        refused.add('preview-song-folder-import');
        const steps = await opened();
        expect(steps.phase.value).toBe('failed');
        expect(steps.failure.value).toBe('Refused');
    });

    it('ignores the late answer of a previous opening', async () => {
        const steps = await opened();
        steps.openCollection({ path: '/late' } as never);
        useImportWizard().open(null);
        await steps.start();
        await new Promise((resolve) => setTimeout(resolve));
        expect(steps.preview.value).toBeNull();
    });

    it('scans a picked folder, a collection and the folder gone back to, and nothing when cancelled', async () => {
        const steps = await opened();
        await steps.chooseFolder();
        expect(channels('preview-song-folder-import')).toBe(1);
        picked = { canceled: false, paths: ['/other'] };
        await steps.chooseFolder();
        steps.openCollection({ path: '/other/set' } as never);
        steps.back();
        expect(sent.filter(([channel]) => channel === 'preview-song-folder-import').map(([, request]) => request)).toEqual([
            { folder: '/music' },
            { folder: '/other' },
            { folder: '/other/set' },
            { folder: '/other' },
        ]);
    });

    it('sends nothing with nothing selected', async () => {
        const steps = await opened();
        steps.setSelected(candidate as never, false);
        await steps.submit();
        expect(channels('import-song-folders')).toBe(0);
    });

    it('returns to the preview and its selection when the import is refused', async () => {
        refused.add('import-song-folders');
        const steps = await opened();
        await steps.submit();
        expect(steps.phase.value).toBe('preview');
        expect(steps.chosen.value).toEqual(['New song']);
        expect(useToast().toasts.at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('imports the chosen names and undoes them once', async () => {
        const steps = await opened();
        await steps.submit();
        expect(steps.phase.value).toBe('report');
        expect(sent.at(-1)).toEqual(['import-song-folders', { folder: '/music', names: ['New song'] }]);
        expect(isFreshSong('song')).toBe(true);
        await Promise.all([useToast().toasts.at(-1)?.action?.run(), steps.undo()]);
        expect(channels('undo-song-folder-import')).toBe(1);
        expect(isFreshSong('song')).toBe(false);
        expect(useImportWizard().state.open).toBe(false);
    });

    it('can try a refused undo again', async () => {
        const steps = await opened();
        await steps.submit();
        refused.add('undo-song-folder-import');
        await steps.undo();
        expect(steps.undone.value).toBe(false);
        await steps.undo();
        expect(channels('undo-song-folder-import')).toBe(2);
    });
});
