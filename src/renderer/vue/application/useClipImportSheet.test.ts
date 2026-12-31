import { beforeEach, describe, expect, it } from 'vitest';
import { deferred, fakeBridge, Refusal, type FakeBridge } from '../testing/fakeBridge';
import { inSetup } from '../testing/inSetup';
import { useClipImportSheet } from './useClipImportSheet';
import { useFootageDialogs } from './useFootageDialogs';
import { isFreshLink } from './useLinkFiles';
import { useToast } from './useToast';

const row = (path: string, state = 'new') => ({ path, state, guess: { songId: 'song', kind: 'teaser' } });
const found = (folder: string) => ({
    folder,
    target: { type: 'step', id: 'step' },
    folderLinked: false,
    songs: [],
    rows: [row(`${folder}/a.mov`), row(`${folder}/b.mov`), row(`${folder}/old.mov`, 'in_library')],
});
const report = (linkIds: string[]) => ({
    imported: linkIds.length,
    inLibrary: 0,
    linkIds,
    skipped: [{ path: '/shoot/b.mov', reason: 'gone' }],
});

let bridge: FakeBridge;
const dialogs = useFootageDialogs();
const toasts = () => useToast().toasts;

beforeEach(() => {
    toasts().splice(0);
    dialogs.state.importing = null;
    bridge = fakeBridge({
        'preview-clip-import': (request) => found((request as { folder: string }).folder),
        'choose-paths': () => ({ canceled: false, paths: ['/picked'] }),
        'import-clips': () => report(['link']),
    });
});

async function open(folder: string | null = '/shoot') {
    dialogs.importInto({ type: 'step', id: 'step' }, 'Shoot', folder);
    const sheet = await inSetup(() => useClipImportSheet());
    await sheet.start();
    return sheet;
}

describe('useClipImportSheet', () => {
    it('previews the linked folder at once and ticks every new clip with its guess', async () => {
        const sheet = await open();
        expect(bridge.of('choose-paths')).toEqual([]);
        expect(bridge.of('preview-clip-import')).toEqual([{ target: { type: 'step', id: 'step' }, folder: '/shoot' }]);
        expect(sheet.files.value).toEqual([
            { path: '/shoot/a.mov', songId: 'song', kind: 'teaser' },
            { path: '/shoot/b.mov', songId: 'song', kind: 'teaser' },
        ]);
    });

    it('opens the picker without a linked folder, and keeps what was shown when it is cancelled', async () => {
        const sheet = await open(null);
        expect(sheet.preview.value?.folder).toBe('/picked');
        bridge.answers['choose-paths'] = () => ({ canceled: true, paths: [] });
        await sheet.chooseFolder();
        expect(bridge.of('preview-clip-import')).toHaveLength(1);
        expect(sheet.preview.value?.folder).toBe('/picked');
    });

    it('shows a refused preview in the sheet, then lets another folder be chosen', async () => {
        bridge.answers['preview-clip-import'] = () => new Refusal('folder.gone');
        const sheet = await open();
        expect([sheet.phase.value, sheet.failure.value]).toEqual(['failed', 'Refused']);
        bridge.answers['preview-clip-import'] = () => found('/picked');
        await sheet.chooseFolder();
        expect(sheet.phase.value).toBe('preview');
    });

    it.each([found('/shoot'), new Refusal('folder.gone')])('ignores a late preview', async (late) => {
        const slow = deferred();
        bridge.answers['preview-clip-import'] = (request) =>
            (request as { folder: string }).folder === '/shoot' ? slow.promise : found('/picked');
        dialogs.importInto({ type: 'step', id: 'step' }, 'Shoot', '/shoot');
        const sheet = await inSetup(() => useClipImportSheet());
        const first = sheet.start();
        await sheet.chooseFolder();
        slow.resolve(late);
        await first;
        expect([sheet.phase.value, sheet.preview.value?.folder, sheet.failure.value]).toEqual(['preview', '/picked', null]);
    });

    it('ignores a preview that answers after the sheet was closed', async () => {
        const slow = deferred();
        bridge.answers['preview-clip-import'] = () => slow.promise;
        dialogs.importInto({ type: 'step', id: 'step' }, 'Shoot', '/shoot');
        const sheet = await inSetup(() => useClipImportSheet());
        const first = sheet.start();
        dialogs.state.importing = null;
        await sheet.start();
        slow.resolve(found('/shoot'));
        await first;
        expect([sheet.phase.value, sheet.preview.value]).toEqual(['choose', null]);
    });

    it('sends one import of the ticked files, and nothing when none is ticked', async () => {
        const sheet = await open();
        sheet.choice.value = { ...sheet.choice.value, selected: new Set() };
        await sheet.submit();
        sheet.choice.value = { ...sheet.choice.value, selected: new Set(['/shoot/a.mov']) };
        await Promise.all([sheet.submit(), sheet.submit()]);
        expect(bridge.of('import-clips')).toEqual([
            {
                target: { type: 'step', id: 'step' },
                folder: '/shoot',
                files: [{ path: '/shoot/a.mov', songId: 'song', kind: 'teaser' }],
                linkFolder: true,
            },
        ]);
        expect(sheet.report.value?.skipped).toEqual([{ path: '/shoot/b.mov', reason: 'gone' }]);
    });

    it.each([
        { case: 'the link is unticked', ticked: false, over: {} },
        { case: 'the folder is already linked', ticked: true, over: { folderLinked: true } },
        { case: 'the target is a song', ticked: true, over: { target: { type: 'song', id: 'song' } } },
    ])('links no folder when $case', async ({ ticked, over }) => {
        bridge.answers['preview-clip-import'] = () => ({ ...found('/shoot'), ...over });
        const sheet = await open();
        sheet.linkFolder.value = ticked;
        await sheet.submit();
        expect(bridge.of('import-clips')).toEqual([expect.objectContaining({ linkFolder: false })]);
    });

    it('offers no Undo when every file was refused', async () => {
        bridge.answers['import-clips'] = () => report([]);
        const sheet = await open();
        await sheet.submit();
        expect(sheet.report.value?.skipped).toHaveLength(1);
        expect(toasts().at(-1)?.action).toBeNull();
        await sheet.undo();
        expect(bridge.of('undo-clip-import')).toEqual([]);
    });

    it('returns to the preview with its ticks, songs and kinds when the import is refused', async () => {
        bridge.answers['import-clips'] = () => new Refusal('folder.gone');
        const sheet = await open();
        sheet.choice.value = {
            selected: new Set(['/shoot/b.mov']),
            tags: new Map([['/shoot/b.mov', { songId: 'other', kind: 'lyric_clip' as const }]]),
        };
        await sheet.submit();
        expect(sheet.phase.value).toBe('preview');
        expect(sheet.files.value).toEqual([{ path: '/shoot/b.mov', songId: 'other', kind: 'lyric_clip' as const }]);
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('undoes with one command and closes the sheet, and can retry a refused undo', async () => {
        const sheet = await open();
        await sheet.submit();
        bridge.answers['undo-clip-import'] = () => new Refusal('clip.gone');
        await sheet.undo();
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
        delete bridge.answers['undo-clip-import'];
        await Promise.all([sheet.undo(), sheet.undo()]);
        expect(bridge.of('undo-clip-import')).toEqual([{ linkIds: ['link'] }, { linkIds: ['link'] }]);
        expect(dialogs.state.importing).toBeNull();
    });

    it.each(['closed', 'opened on another target'])('undoes from the message once the sheet is %s', async (then) => {
        const sheet = await open();
        await sheet.submit();
        const message = toasts().at(-1);
        dialogs.state.importing = null;
        await sheet.start();
        if (then !== 'closed') {
            dialogs.importInto({ type: 'step', id: 'other' }, 'Other', '/other');
            await sheet.start();
        }
        const other = dialogs.state.importing;
        await message?.action?.run();
        expect(bridge.of('undo-clip-import')).toEqual([{ linkIds: ['link'] }]);
        expect(dialogs.state.importing).toBe(other);
    });

    it('leaves a sheet opened since untouched by a late import', async () => {
        const slow = deferred();
        bridge.answers['import-clips'] = () => slow.promise;
        const sheet = await open();
        const first = sheet.submit();
        dialogs.importInto({ type: 'step', id: 'step' }, 'Shoot', '/other');
        await sheet.start();
        sheet.choice.value = { ...sheet.choice.value, selected: new Set(['/other/a.mov']) };
        slow.resolve(report(['late']));
        await first;
        expect([sheet.phase.value, sheet.preview.value?.folder, sheet.report.value]).toEqual(['preview', '/other', null]);
        expect(sheet.choice.value.selected).toEqual(new Set(['/other/a.mov']));
        expect(toasts().at(-1)?.action).not.toBeNull();
        expect(isFreshLink('late')).toBe(true);
    });

    it('leaves a sheet opened since still scanning when a late import is refused', async () => {
        const slow = deferred();
        bridge.answers['import-clips'] = () => slow.promise;
        const sheet = await open();
        const first = sheet.submit();
        dialogs.importInto({ type: 'step', id: 'step' }, 'Shoot', '/other');
        bridge.answers['preview-clip-import'] = () => deferred().promise;
        void sheet.start();
        slow.resolve(new Refusal('folder.gone'));
        await first;
        expect([sheet.phase.value, sheet.report.value]).toEqual(['scanning', null]);
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('sends one removal between the message and the report, and leaves a sheet opened before it answers', async () => {
        const slow = deferred();
        bridge.answers['undo-clip-import'] = () => slow.promise;
        const sheet = await open();
        await sheet.submit();
        const first = sheet.undo();
        await toasts().at(-1)?.action?.run();
        expect(sheet.undone.value).toBe(true);
        dialogs.importInto({ type: 'step', id: 'other' }, 'Other', '/other');
        const other = dialogs.state.importing;
        slow.resolve(null);
        await first;
        expect(bridge.of('undo-clip-import')).toHaveLength(1);
        expect(dialogs.state.importing).toBe(other);
    });
});
