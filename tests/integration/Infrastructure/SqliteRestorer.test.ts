import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Studio } from '../../support/Studio';
import { TestKernel } from '../../support/TestKernel';
import { createTempDir, type TempDir } from '../../support/TempDir';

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
            rows: 44,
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
                tables: { tracks: [{ release_id: 'R', song_id: 'S', position: 1, added_at: 'x' }] },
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
});
