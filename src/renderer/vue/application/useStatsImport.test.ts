import { beforeEach, describe, expect, it } from 'vitest';
import { deferred, fakeBridge, Refusal, type FakeBridge } from '../testing/fakeBridge';
import { inSetup } from '../testing/inSetup';
import { useStatsImport } from './useStatsImport';
import { useToast } from './useToast';

const file = (path: string, over: object = {}) => ({
    path,
    entry: null,
    format: 'csv',
    refusal: null,
    alreadyImportedOn: null,
    needsSong: false,
    songGuess: null,
    asOf: '2027-01-01',
    period: null,
    ...over,
});
const files = [
    file('/good.csv'),
    file('/refused.csv', { refusal: { type: 'file.refused', params: {}, violations: [] } }),
    file('/known.csv', { alreadyImportedOn: '2027-01-01T00:00:00Z' }),
];

let bridge: FakeBridge;
const toasts = () => useToast().toasts;

beforeEach(() => {
    toasts().splice(0);
    bridge = fakeBridge({
        'preview-stats-import': () => ({ files, songs: [] }),
        'import-stats': () => ({ files: 1, rows: 2, unmatched: 0, importIds: ['one', 'two'] }),
    });
});

async function opened() {
    const imports = await inSetup(() => useStatsImport());
    imports.close();
    imports.landed();
    imports.preview(['/good.csv']);
    await imports.read();
    return imports;
}

describe('useStatsImport', () => {
    it('opens on the picked files, not on a cancelled picker, and shows a failed one', async () => {
        const imports = await inSetup(() => useStatsImport());
        imports.close();
        imports.preview([]);
        bridge.answers['choose-paths'] = () => ({ canceled: true, paths: [] });
        await imports.choose();
        expect(imports.state.open).toBe(false);
        bridge.answers['choose-paths'] = () => new Refusal('picker.failed');
        await imports.choose();
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
        bridge.answers['choose-paths'] = () => ({ canceled: false, paths: ['/good.csv'] });
        await imports.choose();
        await imports.read();
        expect(imports.state.open).toBe(true);
        expect(bridge.of('preview-stats-import')).toEqual([{ paths: ['/good.csv'] }]);
    });

    it('keeps a refused file listed and sends only the others', async () => {
        const imports = await opened();
        expect(imports.files.value).toHaveLength(3);
        await imports.submit();
        expect(bridge.of('import-stats')).toEqual([
            { files: [{ path: '/good.csv', entry: null, asOf: '2027-01-01', period: null, songId: null }] },
        ]);
        expect(imports.state.open).toBe(false);
        expect(imports.state.imported).toBe(true);
    });

    it('sends nothing while a file needs its song or none can be imported', async () => {
        bridge.answers['preview-stats-import'] = () => ({ files: [file('/s.csv', { needsSong: true })], songs: [] });
        const imports = await opened();
        await imports.submit();
        bridge.answers['preview-stats-import'] = () => ({ files: files.slice(1), songs: [] });
        await imports.read();
        await imports.submit();
        expect(bridge.of('import-stats')).toEqual([]);
    });

    it('shows a refused preview and ignores a late one', async () => {
        bridge.answers['preview-stats-import'] = () => new Refusal('file.refused');
        const imports = await opened();
        expect([imports.state.phase, imports.state.failure]).toEqual(['failed', 'Refused']);
        const slow = deferred();
        bridge.answers['preview-stats-import'] = () => slow.promise;
        imports.preview(['/old.csv']);
        const late = imports.read();
        bridge.answers['preview-stats-import'] = () => ({ files: [file('/new.csv')], songs: [] });
        imports.preview(['/new.csv']);
        await imports.read();
        slow.resolve(new Refusal('file.refused'));
        await late;
        expect([imports.state.phase, imports.files.value[0]?.path]).toEqual(['preview', '/new.csv']);
    });

    it('keeps the choices when the import is refused', async () => {
        const song = file('/s.csv', { needsSong: true });
        bridge.answers['preview-stats-import'] = () => ({ files: [song], songs: [] });
        bridge.answers['import-stats'] = () => new Refusal('file.refused');
        const imports = await opened();
        const chosen = { asOf: '2027-02-02', period: '7day', songId: 'song' } as const;
        for (const row of imports.files.value) {
            imports.update(row, chosen);
        }
        await imports.submit();
        expect([imports.state.open, imports.state.phase]).toEqual([true, 'preview']);
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
        await imports.submit();
        const sent = { files: [{ path: '/s.csv', entry: null, ...chosen }] };
        expect(bridge.of('import-stats')).toEqual([sent, sent]);
    });

    it('undoes every import of the report with one command, and shows a refusal', async () => {
        const imports = await opened();
        await imports.submit();
        bridge.answers['delete-stat-import'] = () => new Refusal('import.gone');
        await toasts().at(-1)?.action?.run();
        expect(bridge.of('delete-stat-import')).toEqual([{ importIds: ['one', 'two'] }]);
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('leaves a dialog opened since open and unchanged by a late import', async () => {
        const slow = deferred();
        bridge.answers['import-stats'] = () => slow.promise;
        const imports = await opened();
        const first = imports.submit();
        imports.close();
        imports.preview(['/new.csv']);
        await imports.read();
        slow.resolve({ files: 1, rows: 2, unmatched: 0, importIds: ['one'] });
        await first;
        expect([imports.state.open, imports.state.phase, imports.state.imported]).toEqual([true, 'preview', false]);
        expect(imports.state.paths).toEqual(['/new.csv']);
        expect(toasts()).toHaveLength(1);
    });

    it('leaves a dialog opened since still reading when a late import is refused', async () => {
        const slow = deferred();
        bridge.answers['import-stats'] = () => slow.promise;
        const imports = await opened();
        const first = imports.submit();
        imports.close();
        bridge.answers['preview-stats-import'] = () => deferred().promise;
        imports.preview(['/new.csv']);
        void imports.read();
        slow.resolve(new Refusal('file.refused'));
        await first;
        expect([imports.state.open, imports.state.phase]).toEqual([true, 'reading']);
        expect(imports.state.paths).toEqual(['/new.csv']);
        expect(toasts().at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });
});
