import { describe, expect, it } from 'vitest';
import { BackupFiles } from '../../../../src/main/Domain/Data/BackupFiles';
import { ExportDocument } from '../../../../src/main/Domain/Data/ExportDocument';
import { ExportFromNewerVersion } from '../../../../src/main/Domain/Data/Exception/ExportFromNewerVersion';
import { NotAnExport } from '../../../../src/main/Domain/Data/Exception/NotAnExport';
import { Day } from '../../../../src/main/Domain/Shared/Day';

const TABLES = ['library_roots', 'songs', 'stages', 'releases', 'tracks', 'plan_steps', 'file_links', 'preferences'] as const;
const PUBLISHING = ['promotion_marks', 'posts'] as const;
const shape = (latestSchemaVersion: number) => ({
    latestSchemaVersion,
    tablesAt: (version: number): readonly string[] => (version >= 3 ? [...TABLES, ...PUBLISHING] : TABLES),
});
const empty = Object.fromEntries(TABLES.map((table) => [table, []]));

const valid = {
    format: 'injust-releases',
    schemaVersion: 1,
    appVersion: '0.1.0',
    exportedAt: '2026-10-08T07:00:00.000Z',
    tables: { ...empty, songs: [{ id: 'a', title: 'Break Me', bpm: null }], preferences: [{ id: 1, language: 'fr' }] },
};

const without = (table: string): Record<string, unknown> =>
    Object.fromEntries(Object.entries(valid.tables).filter(([name]) => name !== table));

describe('ExportDocument (B5, B7)', () => {
    it('accepts an export of the current or an older schema and counts its rows', () => {
        const document = ExportDocument.of(valid, shape(2), 'export.json');
        expect([document.schemaVersion(), document.rowCount(), document.appVersion, document.exportedAt]).toEqual([
            1,
            2,
            '0.1.0',
            '2026-10-08T07:00:00.000Z',
        ]);
        expect(document.tables()['songs']).toEqual([{ id: 'a', title: 'Break Me', bpm: null }]);
    });

    it.each([
        ['not an object', 'hello'],
        ['another format', { ...valid, format: 'mossydew' }],
        ['no tables', { ...valid, tables: undefined }],
        ['tables as a list', { ...valid, tables: [] }],
        ['no table at all', { ...valid, tables: {} }],
        ['an unknown table', { ...valid, tables: { ...valid.tables, users: [] } }],
        ['a table that is not a list', { ...valid, tables: { ...valid.tables, songs: {} } }],
        ['a row that is not an object', { ...valid, tables: { ...valid.tables, songs: [1] } }],
        ['a value that SQLite cannot store as is', { ...valid, tables: { ...valid.tables, songs: [{ id: 'a', shelved: true }] } }],
        ['no schema version', { ...valid, schemaVersion: undefined }],
        ['a fractional schema version', { ...valid, schemaVersion: 1.5 }],
        ['schema version 0', { ...valid, schemaVersion: 0 }],
    ])('refuses %s', (_, raw) => {
        expect(() => ExportDocument.of(raw, shape(1), 'export.json')).toThrow(NotAnExport);
    });

    it.each(TABLES)('refuses an export missing the %s table', (table) => {
        expect(() => ExportDocument.of({ ...valid, tables: without(table) }, shape(1), 'export.json')).toThrow(
            new NotAnExport('export.json'),
        );
    });

    it('B7 requires exactly the tables of the export’s own schema version', () => {
        const v3 = { ...valid, schemaVersion: 3, tables: { ...empty, promotion_marks: [], posts: [] } };
        expect(Object.keys(ExportDocument.of(valid, shape(3), 'export.json').tables())).toHaveLength(8);
        expect(Object.keys(ExportDocument.of(v3, shape(3), 'export.json').tables())).toHaveLength(10);
        expect(() => ExportDocument.of({ ...valid, schemaVersion: 3 }, shape(3), 'export.json')).toThrow(NotAnExport);
        expect(() => ExportDocument.of({ ...v3, schemaVersion: 2 }, shape(3), 'export.json')).toThrow(NotAnExport);
    });

    it('refuses an export from a newer schema', () => {
        expect(() => ExportDocument.of({ ...valid, schemaVersion: 2 }, shape(1), 'export.json')).toThrow(ExportFromNewerVersion);
    });
});

describe('BackupFiles (B2, B4)', () => {
    it('names one backup per day and the default export', () => {
        expect(BackupFiles.name(Day.of('2026-10-08'))).toBe('injust-releases-2026-10-08.json');
        expect(BackupFiles.exportName(Day.of('2026-10-08'))).toBe('injust-releases-export-2026-10-08.json');
        expect(BackupFiles.withJsonExtension('/Exports/data')).toBe('/Exports/data.json');
        expect(BackupFiles.withJsonExtension('/Exports/data.JSON')).toBe('/Exports/data.JSON');
    });

    it('prunes only backup files, beyond the newest kept', () => {
        const names = [
            'injust-releases-2026-10-01.json',
            'injust-releases-2026-10-03.json',
            'injust-releases-2026-10-02.json',
            'injust-releases-notes.json',
            'other.json',
            'injust-releases-2026-10-04.json.part',
            'injust-releases-export-2026-10-01.json',
        ];
        expect(BackupFiles.toPrune(names, 2)).toEqual(['injust-releases-2026-10-01.json']);
        expect(BackupFiles.toPrune(names, 30)).toEqual([]);
    });
});
