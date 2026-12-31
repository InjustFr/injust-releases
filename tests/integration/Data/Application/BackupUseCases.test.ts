import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BACKUP_QUIET_MS } from '../../../../src/main/Data/Application/BackupScheduler';
import { missing } from '../../../support/FileSystemConditions';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { LATEST_SCHEMA_VERSION } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';

interface ExportJson {
    format: string;
    schemaVersion: number;
    appVersion: string;
    exportedAt: string;
    tables: Record<string, Record<string, unknown>[]>;
}

describe('Backups, export and restore', () => {
    let app: TestKernel;
    let folder: string;

    const read = (path: string): ExportJson => JSON.parse(readFileSync(path, 'utf8')) as ExportJson;

    const chooseFolder = async (path: string | null = folder) => {
        app.native.dialogs.answerOpen(path === null ? null : [path]);
        return app.data('choose-backup-folder', {});
    };

    beforeEach(() => {
        app = TestKernel.boot();
        folder = app.dir.join('home', 'Nextcloud', 'Injust', 'injust-releases-backup');
        mkdirSync(folder, { recursive: true });
    });

    afterEach(() => {
        chmodSync(folder, 0o755);
        app.close();
    });

    describe('choose-backup-folder and configure-backup', () => {
        it('stores the folder chosen in the dialog main opens, and enables backups (B2)', async ({ skip }) => {
            skip(...missing.ignoredCase);
            const settings = await chooseFolder(join(app.dir.join('home'), 'nextcloud', 'INJUST', 'injust-releases-backup'));
            expect(app.native.dialogs.opened).toEqual(['backup-folder']);
            expect(settings.backup).toEqual({
                enabled: true,
                folder,
                displayFolder: '~/Nextcloud/Injust/injust-releases-backup',
                lastBackupAt: null,
                lastError: null,
                nextFileName: 'injust-releases-2026-10-08.json',
            });
        });

        it('keeps the settings when the dialog is canceled', async () => {
            expect((await chooseFolder(null)).backup).toMatchObject({ enabled: false, folder: null });
        });

        it('refuses a folder it cannot write to', async ({ skip }) => {
            skip(...missing.permissions);
            chmodSync(folder, 0o555);
            app.native.dialogs.answerOpen([folder]);
            expect(await app.invoke('choose-backup-folder', {})).toEqual({
                ok: false,
                error: {
                    type: 'data.backup_folder_unavailable',
                    params: { folder: '~/Nextcloud/Injust/injust-releases-backup' },
                    violations: [],
                },
            });
        });

        it('turns backups on only with a writable folder, and off at any time', async ({ skip }) => {
            skip(...missing.permissions);
            expect(await app.invoke('configure-backup', { enabled: true })).toMatchObject({
                error: { type: 'data.backup_not_configured' },
            });
            await chooseFolder();
            expect((await app.data('configure-backup', { enabled: false })).backup).toMatchObject({ enabled: false, folder });
            chmodSync(folder, 0o555);
            expect(await app.invoke('configure-backup', { enabled: true })).toMatchObject({
                error: { type: 'data.backup_folder_unavailable' },
            });
            chmodSync(folder, 0o755);
            expect((await app.data('configure-backup', { enabled: true })).backup.enabled).toBe(true);
        });
    });

    describe('back-up-now', () => {
        it('writes one file a day through a .part file and records it (B2)', async () => {
            await new Studio(app).createSong('Break Me');
            await chooseFolder();

            const report = await app.data('back-up-now', {});

            const file = join(folder, 'injust-releases-2026-10-08.json');
            expect(report).toEqual({ file, at: '2026-10-08T07:00:00.000Z', pruned: 0 });
            expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);
            const document = read(file);
            expect([document.format, document.schemaVersion, document.appVersion, document.exportedAt]).toEqual([
                'injust-releases',
                LATEST_SCHEMA_VERSION,
                '0.1.0',
                '2026-10-08T07:00:00.000Z',
            ]);
            expect(Object.keys(document.tables)).toEqual([
                'library_roots',
                'songs',
                'stages',
                'releases',
                'tracks',
                'plan_steps',
                'shoots',
                'series',
                'file_links',
                'promotion_marks',
                'posts',
                'stat_imports',
                'stat_rows',
                'stat_aliases',
                'contributors',
                'song_writers',
                'song_credits',
                'clips',
                'preferences',
            ]);
            expect(document.tables['songs']?.map((row) => row['title'])).toEqual(['Break Me']);
            expect(Object.keys(document.tables['songs']?.[0] ?? {})[0]).toBe('id');
            expect(readFileSync(file, 'utf8')).toContain('\n  "format": "injust-releases",\n');
            expect((await app.data('show-settings', {})).backup).toMatchObject({
                lastBackupAt: '2026-10-08T07:00:00.000Z',
                lastError: null,
            });

            await app.data('rename-stage', {
                stageId: (await new Studio(app).stage(document.tables['songs']?.[0]?.['id'] as string, 'mixing')).id,
                title: 'Mix',
            });
            app.clock.advance(60_000);
            await app.data('back-up-now', {});
            expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);
            expect(read(file).exportedAt).toBe('2026-10-08T07:01:00.000Z');
        });

        it('keeps the 30 newest backups and touches no other file (B2)', async () => {
            await chooseFolder();
            for (let day = 1; day <= 31; day += 1) {
                writeFileSync(join(folder, `injust-releases-2026-08-${String(day).padStart(2, '0')}.json`), '{}');
            }
            writeFileSync(join(folder, 'other.json'), 'keep');
            writeFileSync(join(folder, 'injust-releases-notes.json'), 'keep');

            expect((await app.data('back-up-now', {})).pruned).toBe(2);

            const names = readdirSync(folder);
            expect(names.filter((name) => /^injust-releases-\d{4}-\d{2}-\d{2}\.json$/.test(name))).toHaveLength(30);
            expect(names).toContain('other.json');
            expect(names).toContain('injust-releases-notes.json');
            expect(names).not.toContain('injust-releases-2026-08-01.json');
            expect(names).not.toContain('injust-releases-2026-08-02.json');
        });

        it('records a failure, which a manual backup reports and a scheduled one only records (B3)', async ({ skip }) => {
            skip(...missing.permissions);
            expect(await app.invoke('back-up-now', {})).toMatchObject({ error: { type: 'data.backup_not_configured' } });
            await chooseFolder();
            chmodSync(folder, 0o555);
            expect(await app.invoke('back-up-now', {})).toMatchObject({ error: { type: 'data.backup_folder_unavailable' } });
            expect((await app.data('show-settings', {})).backup).toMatchObject({
                lastBackupAt: '2026-10-08T07:00:00.000Z',
                lastError: 'data.backup_folder_unavailable',
            });
            app.clock.advance(1000);
            const attempt = app.kernel.handlers.backUpNow.attempt();
            expect([attempt.at.toString(), attempt.error]).toEqual(['2026-10-08T07:00:01.000Z', 'data.backup_folder_unavailable']);
            chmodSync(folder, 0o755);
            expect(app.kernel.handlers.backUpNow.attempt().error).toBeNull();
            expect((await app.data('show-settings', {})).backup.lastError).toBeNull();
        });

        it('records an unexpected failure as shared.unexpected and logs it, never the raw system message (B3)', async () => {
            await chooseFolder();
            const target = join(folder, 'injust-releases-2026-10-08.json');
            mkdirSync(target);
            writeFileSync(join(target, 'inside'), 'keep');
            const attempt = app.kernel.handlers.backUpNow.attempt();
            expect(attempt.error).toBe('shared.unexpected');
            expect((await app.data('show-settings', {})).backup.lastError).toBe('shared.unexpected');
            expect(app.logger.errors.map((entry) => entry.message)).toContain('Backup failed');
            expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);
        });

        it('writes through an exclusive part file: a planted link or a user file is never followed or replaced (B2, B4)', async () => {
            await chooseFolder();
            const master = app.dir.join('home', 'Music', 'Injust', 'Song - Master 2.wav');
            mkdirSync(app.dir.join('home', 'Music', 'Injust'), { recursive: true });
            writeFileSync(master, 'RIFF master');
            symlinkSync(master, join(folder, 'injust-releases-2026-10-08.json.part'));
            const stale = '.injust-releases-2026-10-07.json.0b9d3c2e-1f4a-4c8e-9a51-6d2f0e7b8c13.part';
            writeFileSync(join(folder, stale), '{"half":');
            await app.data('back-up-now', {});
            expect(readFileSync(master, 'utf8')).toBe('RIFF master');
            expect(lstatSync(join(folder, 'injust-releases-2026-10-08.json')).isFile()).toBe(true);
            expect(readdirSync(folder).sort()).toEqual(['injust-releases-2026-10-08.json', 'injust-releases-2026-10-08.json.part']);

            const exports = app.dir.join('Exports');
            mkdirSync(exports);
            writeFileSync(join(exports, 'notes.json.part'), 'my own notes');
            app.native.dialogs.answerSave(join(exports, 'notes.json'));
            await app.data('export-data', {});
            expect(readFileSync(join(exports, 'notes.json.part'), 'utf8')).toBe('my own notes');
            expect(readdirSync(exports).sort()).toEqual(['notes.json', 'notes.json.part']);
        });

        it('is due 10 minutes after the last change, and the backup itself is not a change', async () => {
            await chooseFolder();
            const scheduler = app.kernel.backupScheduler;
            await app.data('back-up-now', {});
            expect(scheduler.pending()).toBe(false);
            app.clock.advance(1000);
            await new Studio(app).createSong('Break Me');
            expect(scheduler.pending()).toBe(true);
            expect(scheduler.due(app.clock.now())).toBe(false);
            app.clock.advance(BACKUP_QUIET_MS);
            expect(scheduler.due(app.clock.now())).toBe(true);
            expect(app.kernel.handlers.backUpNow.attempt().error).toBeNull();
            expect(scheduler.pending()).toBe(false);
            await app.data('back-up-now', {});
            expect(scheduler.pending()).toBe(false);
        });
    });

    describe('export-data', () => {
        it('writes the export to the path chosen in the save dialog, adding .json (B4)', async () => {
            await new Studio(app).createSong('Break Me');
            const target = app.dir.join('Exports', 'my data');
            mkdirSync(app.dir.join('Exports'));
            app.native.dialogs.answerSave(target);

            const report = await app.data('export-data', {});

            expect(app.native.dialogs.saved).toEqual([{ purpose: 'export-data', defaultName: 'injust-releases-export-2026-10-08.json' }]);
            expect(report).toEqual({ canceled: false, file: `${target}.json`, rows: 16 });
            expect(read(`${target}.json`).tables['songs']).toHaveLength(1);
            expect(readdirSync(app.dir.join('Exports'))).toEqual(['my data.json']);
            expect(await app.data('export-data', {})).toEqual({ canceled: true });
        });
    });

    describe('restore-from-export', () => {
        it('checks the export, records it for the next start and relaunches (B5)', async () => {
            await chooseFolder();
            const backup = (await app.data('back-up-now', {})).file;
            app.native.dialogs.answerOpen([backup]);

            expect(await app.data('restore-from-export', {})).toEqual({ canceled: false });

            expect(app.native.lifecycle.relaunches).toBe(1);
            const pointer = JSON.parse(readFileSync(join(app.kernel.config.userDataDir, 'restore-pending.json'), 'utf8')) as unknown;
            expect(pointer).toEqual({ path: backup, requestedAt: '2026-10-08T07:00:00.000Z' });
        });

        it('refuses a file that is not an export, or one from a newer app, without relaunching', async () => {
            const notes = app.dir.join('notes.json');
            writeFileSync(notes, '{"hello": true}');
            const newer = app.dir.join('newer.json');
            writeFileSync(newer, JSON.stringify({ format: 'injust-releases', schemaVersion: 99, tables: {} }));
            const broken = app.dir.join('broken.json');
            writeFileSync(broken, '{');
            const empty = app.dir.join('empty.json');
            writeFileSync(empty, JSON.stringify({ format: 'injust-releases', schemaVersion: 1, tables: {} }));
            for (const [path, error] of [
                [notes, { type: 'data.not_an_export', params: { name: 'notes.json' } }],
                [broken, { type: 'data.not_an_export', params: { name: 'broken.json' } }],
                [empty, { type: 'data.not_an_export', params: { name: 'empty.json' } }],
                [newer, { type: 'data.newer_export', params: { version: 99 } }],
            ] as const) {
                app.native.dialogs.answerOpen([path]);
                expect(await app.invoke('restore-from-export', {})).toMatchObject({ ok: false, error });
            }
            expect(await app.data('restore-from-export', {})).toEqual({ canceled: true });
            expect(app.native.lifecycle.relaunches).toBe(0);
            expect(existsSync(join(app.kernel.config.userDataDir, 'restore-pending.json'))).toBe(false);
        });
    });
});
