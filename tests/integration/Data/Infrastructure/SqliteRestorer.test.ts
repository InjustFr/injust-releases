import { EXPORT_TABLES } from '../../../../src/main/Data/Infrastructure/Persistence/Sqlite/ExportTables';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Shared/Domain/Day';
import { EXPORT_FIXTURES } from '../../../support/ExportFixtures';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { createTempDir, type TempDir } from '../../../support/TempDir';
import { writeMp4 } from '../../../support/VideoFixtures';

const EMPTY_TABLES = Object.fromEntries(
    ['library_roots', 'songs', 'stages', 'releases', 'tracks', 'plan_steps', 'file_links', 'preferences'].map((table) => [table, []]),
);

describe('restore at the next start (B5)', () => {
    let dir: TempDir;
    let userData: string;
    let app: TestKernel | null = null;

    const boot = (): TestKernel => {
        app?.close();
        app = TestKernel.boot({ userDataDir: userData });
        return app;
    };

    const pointTo = (path: string): void => {
        writeFileSync(join(userData, 'restore-pending.json'), JSON.stringify({ path, requestedAt: '2026-10-08T07:00:00.000Z' }));
    };

    const exportNow = async (kernel: TestKernel, name: string): Promise<string> => {
        const path = dir.join(name);
        kernel.native.dialogs.answerSave(path);
        await kernel.data('export-data', {});
        return path;
    };

    beforeEach(() => {
        dir = createTempDir();
        userData = dir.join('userData');
    });

    afterEach(() => {
        app?.close();
        app = null;
        dir.dispose();
    });

    it('replaces the data with the export, keeps a snapshot and reports it once', async () => {
        const first = boot();
        const song = await new Studio(first).createSong('Break Me');
        await first.data('create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
        const exported = await exportNow(first, 'export.json');
        await first.data('edit-song', {
            id: song,
            title: 'Changed after export',
            bpm: null,
            key: null,
            tuning: null,
            durationSeconds: null,
            isrc: null,
            notes: null,
        });
        await new Studio(first).createSong('Created after export');
        pointTo(exported);

        const second = boot();

        const session = await second.data('show-session', {});
        expect(session.bootNotice).toEqual({
            type: 'restored',
            rows: 48,
            snapshot: expect.stringMatching(/^before-restore-\d{8}T\d{6}\.sqlite$/) as unknown,
        });
        expect((await second.data('list-songs', {})).songs.map((summary) => summary.title)).toEqual(['Break Me']);
        expect((await second.data('list-releases', {})).releases.map((release) => release.title)).toEqual(['Untitled EP']);
        expect(existsSync(join(userData, 'restore-pending.json'))).toBe(false);
        expect(readdirSync(join(userData, 'snapshots')).filter((name) => name.startsWith('before-restore-'))).toHaveLength(1);
        expect(readdirSync(userData).filter((name) => name.startsWith('restore-'))).toEqual([]);
        const roundTrip = await exportNow(second, 'again.json');
        const tables = (path: string): unknown => (JSON.parse(readFileSync(path, 'utf8')) as { tables: unknown }).tables;
        expect(tables(roundTrip)).toEqual(tables(exported));

        const third = boot();
        expect((await third.data('show-session', {})).bootNotice).toBeNull();
    });

    it('leaves the data untouched and reports why when the export is broken', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const broken = dir.join('broken.json');
        writeFileSync(broken, JSON.stringify({ format: 'injust-releases', schemaVersion: 1, tables: { songs: [{ id: 'X', nope: 1 }] } }));
        pointTo(broken);

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toEqual({
            type: 'restore_failed',
            error: { type: 'data.not_an_export', params: { name: 'broken.json' }, violations: [] },
        });
        expect((await second.data('list-songs', {})).songs.map((summary) => summary.title)).toEqual(['Break Me']);
        expect(existsSync(join(userData, 'restore-pending.json'))).toBe(false);
        expect(readdirSync(userData).filter((name) => name.startsWith('restore-'))).toEqual([]);
    });

    it('refuses rows that break the schema and reports an unexpected failure', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const invalid = dir.join('invalid.json');
        writeFileSync(
            invalid,
            JSON.stringify({
                format: 'injust-releases',
                schemaVersion: 1,
                tables: { ...EMPTY_TABLES, tracks: [{ release_id: 'R', song_id: 'S', position: 1, added_at: 'x' }] },
            }),
        );
        pointTo(invalid);

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toEqual({
            type: 'restore_failed',
            error: { type: 'shared.unexpected', params: {}, violations: [] },
        });
        expect(second.logger.errors.map((entry) => entry.message)).toContain('Restore failed');
        expect((await second.data('list-songs', {})).songs).toHaveLength(1);
    });

    it('refuses an export with a missing or unknown table, naming the file, and keeps the data', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const exported = await exportNow(first, 'export.json');
        const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, unknown> };
        const missing = dir.join('missing.json');
        writeFileSync(missing, JSON.stringify({ ...document, tables: {} }));
        const extra = dir.join('extra.json');
        writeFileSync(extra, JSON.stringify({ ...document, tables: { ...document.tables, users: [] } }));

        for (const [path, name] of [
            [missing, 'missing.json'],
            [extra, 'extra.json'],
        ] as const) {
            pointTo(path);
            const next = boot();
            expect((await next.data('show-session', {})).bootNotice).toEqual({
                type: 'restore_failed',
                error: { type: 'data.not_an_export', params: { name }, violations: [] },
            });
            expect((await next.data('list-songs', {})).songs.map((summary) => summary.title)).toEqual(['Break Me']);
        }
    });

    it('keeps the backup settings of this install, never the folder written in the export (B2)', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const exported = await exportNow(first, 'export.json');
        const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, Record<string, unknown>[]> };
        const songFolder = dir.join('home', 'Music', 'Injust', 'Some Song');
        mkdirSync(songFolder, { recursive: true });
        const preferences = (document.tables['preferences'] ?? []).map((row) => ({
            ...row,
            backup_enabled: 1,
            backup_folder: songFolder,
            last_backup_at: '2026-01-01T00:00:00.000Z',
        }));
        const planted = dir.join('planted.json');
        writeFileSync(planted, JSON.stringify({ ...document, tables: { ...document.tables, preferences } }));
        const chosen = dir.join('home', 'Nextcloud', 'Injust', 'injust-releases-backup');
        mkdirSync(chosen, { recursive: true });
        first.native.dialogs.answerOpen([chosen]);
        await first.data('choose-backup-folder', {});
        pointTo(planted);

        const second = boot();
        expect((await second.data('show-settings', {})).backup).toMatchObject({ enabled: true, folder: chosen, lastBackupAt: null });
        second.close();
        app = null;

        userData = dir.join('fresh');
        mkdirSync(userData);
        pointTo(planted);
        const fresh = boot();
        expect((await fresh.data('show-settings', {})).backup).toMatchObject({ enabled: false, folder: null, lastBackupAt: null });
        expect(await fresh.invoke('back-up-now', {})).toMatchObject({ ok: false });
        expect(readdirSync(songFolder)).toEqual([]);
    });

    it('removes stale -wal and -shm files beside the live database before swapping the restored one in', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const exported = await exportNow(first, 'export.json');
        await new Studio(first).createSong('Created after export');
        first.close();
        app = null;
        const live = join(userData, 'injust-releases.sqlite');
        writeFileSync(`${live}-wal`, 'stale write-ahead log');
        writeFileSync(`${live}-shm`, 'stale shared memory');
        pointTo(exported);

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect((await second.data('list-songs', {})).songs.map((summary) => summary.title)).toEqual(['Break Me']);
        for (const suffix of ['-wal', '-shm']) {
            const path = `${live}${suffix}`;
            expect(existsSync(path) ? readFileSync(path, 'utf8').startsWith('stale') : false).toBe(false);
        }
    });

    it('sets a damaged database aside instead of snapshotting it', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const exported = await exportNow(first, 'export.json');
        first.close();
        app = null;
        writeFileSync(join(userData, 'injust-releases.sqlite'), 'this is not a database');
        pointTo(exported);

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toMatchObject({
            type: 'restored',
            snapshot: expect.stringMatching(/^injust-releases\.corrupt-\d{8}T\d{6}\.sqlite$/) as unknown,
        });
        expect((await second.data('list-songs', {})).songs).toHaveLength(1);
        expect(readdirSync(userData).some((name) => name.startsWith('injust-releases.corrupt-'))).toBe(true);
    });

    it('restores into a fresh install', async () => {
        const first = boot();
        await new Studio(first).createSong('Break Me');
        const exported = await exportNow(first, 'export.json');
        first.close();
        app = null;
        userData = dir.join('fresh');
        mkdirSync(userData);
        pointTo(exported);

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored', snapshot: null });
        expect((await second.data('list-songs', {})).songs).toHaveLength(1);
    });

    it('B7 restores an export made before Publishing into the latest schema, with default settings and no posts', async () => {
        const first = boot();
        await first.data('configure-publishing', {
            everyDays: 4,
            dayBefore: 0,
            releaseDay: 1,
            dayAfter: 0,
            platforms: ['tiktok'],
            shootBatch: 20,
        });
        first.close();
        app = null;
        pointTo(join(EXPORT_FIXTURES, 'v1.json'));

        const second = boot();

        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect((await second.data('show-settings', {})).publishing).toEqual({
            everyDays: 2,
            dayBefore: 1,
            releaseDay: 3,
            dayAfter: 1,
            platforms: ['instagram', 'tiktok', 'youtube_shorts'],
            shootBatch: 20,
        });
        expect(second.kernel.database.all('SELECT * FROM posts')).toEqual([]);
        const custom = second.kernel.database.all<{ position: number }>('SELECT position FROM plan_steps WHERE template_key IS NULL');
        expect(custom.every((row) => row.position >= 38)).toBe(true);
    });

    it('B7 restores a v15 export, giving each series its videos per shoot and each shoot its series', async () => {
        mkdirSync(userData, { recursive: true });
        pointTo(join(EXPORT_FIXTURES, 'v15.json'));
        const restored = boot();
        const { series } = await restored.data('show-series', {});
        expect(Object.fromEntries(series.map((entry) => [entry.name, entry.videosPerShoot]))).toMatchObject({ Performance: 12, Gear: 1 });
        expect((await restored.data('show-footage', {})).batchShoots.map((shoot) => shoot.series?.name ?? null)).toContain('Performance');
    });

    it('B7 exports and restores a song’s take and closeness, and leaves both empty from an older export', async () => {
        const first = boot();
        const id = await new Studio(first).createSong('Dark Anger');
        await first.data('choose-song-take', { songId: id, take: 'like' });
        await first.data('choose-song-closeness', { songId: id, closeness: 'rough' });
        const path = await exportNow(first, 'opinions.json');
        await first.data('choose-song-take', { songId: id, take: null });
        pointTo(path);
        expect(await boot().data('show-song', { id })).toMatchObject({ take: 'like', closeness: 'rough' });
        pointTo(join(EXPORT_FIXTURES, 'v19.json'));
        const { songs } = await boot().data('list-songs', {});
        expect(songs.length).toBeGreaterThan(0);
        expect(songs.filter((song) => song.take !== null || song.closeness !== null)).toEqual([]);
    });

    it('B7 round-trips an export with promotion marks, posts and publishing settings', async () => {
        mkdirSync(userData, { recursive: true });
        pointTo(join(EXPORT_FIXTURES, 'v3.json'));
        const restored = boot();
        expect((await restored.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect((await restored.data('show-settings', {})).publishing).toMatchObject({
            everyDays: 3,
            releaseDay: 2,
            platforms: ['tiktok', 'instagram'],
        });
        const again = await exportNow(restored, 'again.json');
        const tables = (path: string): Record<string, unknown> =>
            (JSON.parse(readFileSync(path, 'utf8')) as { tables: Record<string, unknown> }).tables;
        const original = tables(join(EXPORT_FIXTURES, 'v3.json'));
        expect(Object.keys(tables(again))).toEqual([...EXPORT_TABLES]);
        expect(tables(again)['stat_imports']).toEqual([]);
        expect(tables(again)['clips']).toEqual([]);
        expect(tables(again)['shoots']).toEqual([]);
        expect(tables(again)['promotion_marks']).toEqual(original['promotion_marks']);
        expect((tables(again)['posts'] as Record<string, unknown>[]).filter((row) => row['blank'] === 0)).toEqual(
            (original['posts'] as Record<string, unknown>[]).map((row) => ({
                ...row,
                blank: 0,
                shot_at: null,
                episode_from: null,
                covers_day: null,
                cut_at: null,
                shoot_id: null,
                series_id: /^[rw]:/.test(String(row['slot'])) ? PERFORMANCE_SERIES_ID : null,
            })),
        );
        for (const table of ['contributors', 'song_writers', 'song_credits']) {
            expect(tables(again)[table], table).toEqual([]);
        }
        expect(tables(again)['preferences']).toEqual(
            (original['preferences'] as Record<string, unknown>[]).map((row) => ({
                ...row,
                artist_name: null,
                label_name: null,
                shoot_batch: 20,
                post_rhythm_before: '',
                rhythm_series_id: PERFORMANCE_SERIES_ID,
            })),
        );
    });

    it('B7 round-trips clips with their tags, picks and used days', async () => {
        const first = boot();
        const studio = new Studio(first);
        const song = await studio.createSong('She Needs Help');
        const take = writeMp4(dir.join('Shoot', 'snh_gtr_take1.mov'));
        const other = writeMp4(dir.join('Shoot', 'snh_gtr_take2.mov'));
        const linked = await first.data('link-files', { target: { type: 'song', id: song }, paths: [take, other], kind: null });
        const [one, two] = linked.linked.map((link) => link.id);
        await first.data('add-post', {
            day: '2026-10-10',
            songId: song,
            kind: 'guitar_playthrough',
            title: null,
            notes: null,
            clipIds: [one],
        });
        await first.data('tag-clips', { clips: [{ linkId: one, songId: song, kind: 'guitar_playthrough' }] });
        await first.data('mark-clips-used', { clips: [{ linkId: two, on: '2026-10-01' }] });
        const exported = await exportNow(first, 'export.json');
        const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, Record<string, unknown>[]> };
        expect(document.tables['clips']?.map((row) => [row['link_id'], row['kind'], row['used_on']])).toEqual(
            [
                [one, 'guitar_playthrough', null],
                [two, null, '2026-10-01'],
            ].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
        );
        pointTo(exported);
        const second = boot();
        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        const again = await exportNow(second, 'again.json');
        const tables = (path: string): unknown => (JSON.parse(readFileSync(path, 'utf8')) as { tables: unknown }).tables;
        expect(tables(again)).toEqual(tables(exported));
    });

    it('B7 round-trips a created series with its earlier cadence, the rhythm feeding it and a post in it', async () => {
        const first = boot();
        const today = Day.of((await first.data('show-series', {})).today);
        const fields = { name: 'Gear', premise: 'One pedal.', rules: null, videos: [{ day: 1, kind: null }], videosPerShoot: 4 };
        const created = await first.data('create-series', { ...fields, everyDays: 7, firstOn: today.plus(1).toString(), state: 'pilot' });
        const gear = created.series.find((series) => series.name === 'Gear')?.id ?? '';
        await first.data('edit-series', { seriesId: gear, ...fields, everyDays: 3, firstOn: today.plus(10).toString() });
        await first.data('choose-rhythm-series', { seriesId: gear });
        await first.data('add-post', { day: today.plus(2).toString(), songId: null, kind: null, title: null, notes: null, seriesId: gear });
        const exported = await exportNow(first, 'export.json');
        const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, Record<string, unknown>[]> };
        expect(document.tables['series']?.find((row) => row['id'] === gear)).toMatchObject({
            state: 'active',
            first_on: today.plus(10).toString(),
            state_before_rhythm: 'pilot',
        });
        expect(document.tables['preferences']?.[0]?.['rhythm_series_id']).toBe(gear);
        expect(document.tables['posts']?.filter((row) => row['blank'] === 0).map((row) => row['series_id'])).toEqual([gear]);
        pointTo(exported);
        const second = boot();
        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        const again = await exportNow(second, 'again.json');
        const tables = (path: string): unknown => (JSON.parse(readFileSync(path, 'utf8')) as { tables: unknown }).tables;
        expect(tables(again)).toEqual(tables(exported));
        expect((await second.data('show-series', {})).rhythmSeries).toEqual({ id: gear, name: 'Gear' });
    });

    it('keeps this install’s Instagram connection, due for a refresh, and an export never carries it', async () => {
        const first = boot();
        first.kernel.database.exec(
            "INSERT INTO stats_connections VALUES ('instagram', '01M4FA63F1AFZDN9RDCG2MTB3Q', 'sealed:dG9rZW4=', '2026-10-01T07:00:00.000Z', NULL, '2026-10-08T07:00:00.000Z', NULL, 0, 2)",
        );
        const exported = await exportNow(first, 'export.json');
        expect(readFileSync(exported, 'utf8')).not.toContain('sealed:');
        pointTo(exported);

        const second = boot();

        expect(second.kernel.database.get('SELECT sealed_token, last_good_at, reels FROM stats_connections')).toEqual({
            sealed_token: 'sealed:dG9rZW4=',
            last_good_at: null,
            reels: 2,
        });
    });

    it('keeps this install’s TikTok connection too', async () => {
        const first = boot();
        first.kernel.database.exec(
            "INSERT INTO stats_connections VALUES ('tiktok', '01M4FA63F1AFZDN9RDCG2MTB3R', 'sealed:dGlrdG9r', '2026-10-01T07:00:00.000Z', NULL, NULL, NULL, 0, NULL)",
        );
        pointTo(await exportNow(first, 'export.json'));

        const second = boot();

        expect(second.kernel.database.get('SELECT platform, sealed_token FROM stats_connections')).toEqual({
            platform: 'tiktok',
            sealed_token: 'sealed:dGlrdG9r',
        });
    });

    it('B5 and T11 keep this install’s task sharing row through a restore, and an export never carries it', async () => {
        const first = boot();
        await first.data('configure-task-sharing', { enabled: true });
        const before = first.kernel.database.get<{ instance_id: string; feed_seq: number }>(
            'SELECT instance_id, feed_seq FROM task_sharing',
        );
        const exported = await exportNow(first, 'export.json');
        const document = JSON.parse(readFileSync(exported, 'utf8')) as { tables: Record<string, unknown> };
        expect(Object.keys(document.tables)).not.toContain('task_sharing');
        expect(JSON.stringify(document)).not.toContain(before?.instance_id ?? 'missing');
        pointTo(exported);
        const second = boot();
        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect(second.kernel.database.get('SELECT instance_id, feed_seq FROM task_sharing')).toEqual(before);
        expect((await second.data('show-settings', {})).taskSharing.enabled).toBe(true);
    });

    it('B5 and T11 keep this install’s MossyDew links and cursor through a restore, and an export never carries them', async () => {
        const first = boot();
        await first.data('configure-task-sharing', { enabled: true });
        first.kernel.database.exec(
            "INSERT INTO mossydew_links VALUES ('step:kept', 'task-kept', 'abcd1234', 1, NULL); UPDATE task_sharing SET mossydew_cursor = '2027-07-01T07:00:00+00:00'",
        );
        const exported = await exportNow(first, 'export.json');
        expect(readFileSync(exported, 'utf8')).not.toContain('task-kept');
        pointTo(exported);
        const second = boot();
        expect((await second.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect(second.kernel.database.all('SELECT * FROM mossydew_links')).toEqual([
            { item: 'step:kept', task_id: 'task-kept', revision: 'abcd1234', done: 1, pending: null },
        ]);
        expect(second.kernel.database.get('SELECT mossydew_cursor FROM task_sharing')).toEqual({
            mossydew_cursor: '2027-07-01T07:00:00+00:00',
        });
    });

    it('B5 restores into a fresh install without a task sharing row', async () => {
        mkdirSync(userData, { recursive: true });
        pointTo(join(EXPORT_FIXTURES, 'v4.json'));
        const restored = boot();
        expect((await restored.data('show-session', {})).bootNotice).toMatchObject({ type: 'restored' });
        expect(restored.kernel.database.all('SELECT * FROM task_sharing')).toEqual([]);
    });
});
