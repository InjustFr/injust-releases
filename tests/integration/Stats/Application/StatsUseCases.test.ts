import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StatsImportFileRequest } from '../../../../src/contract/channels';
import type { StatsImportPreviewFileView, StatsView } from '../../../../src/contract/views';
import { SAMPLE, samplePath, samplesFingerprint, sampleBytes, STATS_SAMPLES, zipOf } from '../../../support/StatsFixtures';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const BEFORE = samplesFingerprint();

const failure = (type: string, params: Record<string, unknown> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const request = (file: StatsImportPreviewFileView, songId: string | null = null): StatsImportFileRequest => ({
    path: file.path,
    entry: file.entry,
    asOf: file.asOf,
    period: file.period,
    songId: songId ?? file.songGuess,
});

const count = (app: TestKernel, table: string): number =>
    app.kernel.database.get<{ n: number }>(`SELECT count(*) AS n FROM ${table}`)?.n ?? -1;

describe('Stats use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let ep: string;
    let single: string;
    let songs: Record<string, string>;

    const preview = (...paths: string[]) => app.data('preview-stats-import', { paths });

    const importFiles = async (...paths: string[]) => {
        const view = await preview(...paths);
        return app.data('import-stats', { files: view.files.filter((file) => file.refusal === null).map((file) => request(file)) });
    };

    const unmatched = (view: StatsView, label: string) => {
        const row = view.unmatched.find((candidate) => candidate.label?.startsWith(label) === true);
        if (row === undefined) {
            throw new Error(`No unmatched row ${label}`);
        }
        return row;
    };

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2026-04-01T09:00:00+02:00' });
        studio = new Studio(app);
        single = await studio.createRelease('Rouge Néon', 'single', '2026-05-15');
        ep = await studio.createRelease('Les Heures Creuses', 'ep', '2026-07-10');
        const [rouge] = await studio.addSongs(single, ['Rouge Néon']);
        const [heures, sansFilet, cendres] = await studio.addSongs(ep, ['Les Heures Creuses', 'Sans Filet', 'Cendres, encore']);
        songs = { rouge: rouge ?? '', heures: heures ?? '', sansFilet: sansFilet ?? '', cendres: cendres ?? '' };
        app.walkTo('2026-10-01T09:00:00+02:00');
    });

    afterEach(() => {
        app.close();
    });

    afterAll(() => {
        expect(samplesFingerprint()).toEqual(BEFORE);
    });

    it('N10 list-songs gives a liked idea, per platform, the views of its most viewed video, never a sum', async () => {
        const idea = await studio.createSong('Idea');
        await studio.createSong('Silent');
        await app.data('choose-song-take', { songId: idea, take: 'like' });
        const silent = (await app.data('list-songs', {})).songs.find((song) => song.title === 'Silent')?.id ?? '';
        await app.data('choose-song-take', { songId: silent, take: 'like' });
        for (const day of ['2026-10-02', '2026-10-03']) {
            await app.data('add-post', { day, songId: idea, kind: 'blooper', title: null, notes: null });
        }
        const [first, second] = (await app.data('show-publishing', {})).posts
            .filter((post) => post.song?.id === idea)
            .map((post) => post.key);
        const reels = app.dir.join('Oct-01-2026_Oct-01-2026_2.csv');
        writeFileSync(reels, '"Post ID","Publish time","Post type",Views\n901,10/02/2026 12:00,IG reel,0\n');
        const shorts = app.dir.join('Table data.csv');
        writeFileSync(
            shorts,
            'Content,Video title,Video publish time,Duration,Views\nTotal,,,,1200\nidea0000001,One,"Oct 2, 2026",20,1000\nidea0000002,Two,"Oct 3, 2026",20,200\n',
        );
        await importFiles(reels, shorts);
        for (const [external, key] of [
            ['901', first],
            ['idea0000001', first],
            ['idea0000002', second],
        ]) {
            const row = app.kernel.database.get<{ id: string }>('SELECT id FROM stat_rows WHERE external_key = :external', {
                external: external ?? '',
            });
            await app.data('match-stat-row', { rowId: row?.id ?? '', to: { type: 'post', key: key ?? '' } });
        }
        const figures = async () =>
            Object.fromEntries((await app.data('list-songs', {})).songs.map((song) => [song.title, song.videoViews]));
        const expected = [
            { source: 'instagram', views: 0 },
            { source: 'youtube_shorts', views: 1000 },
        ];
        expect(await figures()).toMatchObject({ Idea: expected, Silent: [], 'Rouge Néon': null });
        await app.data('choose-song-take', { songId: idea, take: 'unsure' });
        expect(await figures()).toMatchObject({ Idea: null });
        await app.data('choose-song-take', { songId: idea, take: 'like' });
        expect(await figures()).toMatchObject({ Idea: expected });
    });

    describe('preview-stats-import', () => {
        it('previews every sample: formats, as-of days, periods, refusals, counts; nothing is written', async () => {
            const view = await preview(...Object.values(SAMPLE).map(samplePath));
            expect(view.files.map((file) => [file.name, file.format, file.refusal?.type ?? null, file.asOf, file.period])).toEqual([
                ['ExampleArtist-audience-timeline.csv', 's4a_audience', null, '2026-09-30', null],
                ['ExampleArtist-playlists-28day.csv', null, 'stats.not_imported.playlists', '2026-10-01', null],
                ['ExampleArtist-songs-28day.csv', 's4a_songs', null, '2026-10-01', '28day'],
                ['ExampleArtist-songs-all.csv', 's4a_songs', null, '2026-10-01', 'all'],
                ['Sans Filet-timeline.csv', 's4a_song_timeline', null, '2026-10-01', null],
                ['Jul-01-2026_Sep-28-2026_1234567890123456.csv', 'ig_posts', null, '2026-09-28', null],
                ['Jul-01-2026_Sep-28-2026_1234567890123456_FR.csv', 'ig_posts', null, '2026-09-28', null],
                ['Nov-01-2025_Nov-30-2025_1234567890123456.csv', 'ig_posts', null, '2025-11-30', null],
                ['Content.csv', 'tt_content', null, '2026-09-28', null],
                ['Overview.csv', 'tt_overview', null, '2026-09-28', null],
                ['Table data.csv', 'yt_table', null, '2026-10-01', null],
                ['Chart data.csv', null, 'stats.not_imported.chart', '2026-10-01', null],
                ['Totals.csv', null, 'stats.not_imported.totals', '2026-10-01', null],
            ]);
            const timeline = view.files[4];
            expect([timeline?.needsSong, timeline?.songGuess]).toEqual([true, songs['sansFilet']]);
            expect(view.files[2]?.counts).toEqual({ rows: 5, new: 5, updated: 0, unchanged: 0, unmatched: 1, notVideo: 0 });
            expect(view.files[5]?.counts).toMatchObject({ rows: 7, new: 7, notVideo: 1 });
            expect(view.files[6]?.counts).toMatchObject({ rows: 4, new: 0, updated: 4 });
            expect(view.songs.map((song) => song.title)).toEqual(['Cendres, encore', 'Les Heures Creuses', 'Rouge Néon', 'Sans Filet']);
            expect(count(app, 'stat_imports') + count(app, 'stat_rows')).toBe(0);
        });

        it('reads a zip’s CSV entries and refuses a 21st file as a whole selection', async () => {
            const zip = app.dir.join('TikTok.zip');
            writeFileSync(
                zip,
                zipOf([
                    { name: 'Content.csv', data: sampleBytes(SAMPLE.tiktokContent) },
                    { name: 'Overview.csv', data: sampleBytes(SAMPLE.tiktokOverview) },
                ]),
            );
            const view = await preview(zip, app.dir.join('missing.csv'));
            expect(view.files.map((file) => [file.name, file.entry, file.format, file.refusal?.type ?? null])).toEqual([
                ['Content.csv', 'Content.csv', 'tt_content', null],
                ['Overview.csv', 'Overview.csv', 'tt_overview', null],
                ['missing.csv', null, null, 'stats.unreadable.missing'],
            ]);
            expect(
                await app.invoke('preview-stats-import', { paths: Array.from({ length: 21 }, () => samplePath(SAMPLE.songs28)) }),
            ).toEqual(failure('stats.too_many_files', { max: 20 }));
        });

        it('reads YouTube’s zip: its table is imported, its chart and totals are refused', async () => {
            const zip = app.dir.join('YouTube.zip');
            writeFileSync(
                zip,
                zipOf([
                    { name: 'Table data.csv', data: sampleBytes(SAMPLE.youtubeTable) },
                    { name: 'Chart data.csv', data: sampleBytes(SAMPLE.youtubeChart) },
                    { name: 'Totals.csv', data: sampleBytes(SAMPLE.youtubeTotals) },
                ]),
            );
            const view = await preview(zip);
            expect(view.files.map((file) => [file.entry, file.format, file.refusal?.type ?? null])).toEqual([
                ['Table data.csv', 'yt_table', null],
                ['Chart data.csv', null, 'stats.not_imported.chart'],
                ['Totals.csv', null, 'stats.not_imported.totals'],
            ]);
            const report = await app.data('import-stats', { files: view.files.slice(0, 1).map((file) => request(file)) });
            expect(report).toMatchObject({ files: 1, rows: 3 });
            expect(app.kernel.database.get('SELECT file_name, entry_name FROM stat_imports')).toEqual({
                file_name: 'YouTube.zip',
                entry_name: 'Table data.csv',
            });
        });

        it('counts the 50,000 rows of a zip across its entries and refuses the whole zip over them', async () => {
            const zip = app.dir.join('rows.zip');
            const table = Buffer.from(`date,streams\n${'2026-07-10,1\n'.repeat(30_000)}`);
            writeFileSync(
                zip,
                zipOf([
                    { name: 'a-timeline.csv', data: table },
                    { name: 'b-timeline.csv', data: table },
                ]),
            );
            const view = await preview(zip);
            expect(view.files.map((file) => [file.name, file.entry, file.refusal?.type ?? null])).toEqual([
                ['rows.zip', null, 'stats.too_large'],
            ]);
        });

        it('refuses the files past 100,000 rows in one selection', async () => {
            const paths = ['a', 'b', 'c'].map((name) => {
                const path = app.dir.join(`${name}-timeline.csv`);
                writeFileSync(path, `date,streams\n${'2026-07-10,1\n'.repeat(40_000)}`);
                return path;
            });
            const view = await preview(...paths);
            expect(view.files.map((file) => [file.name, file.refusal?.type ?? null])).toEqual([
                ['a-timeline.csv', null],
                ['b-timeline.csv', null],
                ['c-timeline.csv', 'stats.too_large'],
            ]);
        });

        it('refuses 20 zips of an entry over 20 MB unpacked before inflating them', async () => {
            const bytes = zipOf([{ name: 'Posts.csv', data: Buffer.from(`date,streams\n${'x'.repeat(21 * 1024 * 1024)}`) }]);
            const paths = Array.from({ length: 20 }, (_, index) => {
                const path = app.dir.join(`posts-${String(index)}.zip`);
                writeFileSync(path, bytes);
                return path;
            });
            const started = performance.now();
            const view = await preview(...paths);
            expect(performance.now() - started).toBeLessThan(1_000);
            expect(new Set(view.files.map((file) => file.refusal?.type))).toEqual(new Set(['stats.too_large']));
            expect(view.files).toHaveLength(20);
        });

        it('refuses the files past 50 MB of unpacked text in one selection, before reading them', async () => {
            const huge = (name: string): string => {
                const path = app.dir.join(name);
                writeFileSync(path, zipOf([{ name: 'a.csv', data: Buffer.from(`date,streams\n${'x'.repeat(20 * 1024 * 1024 - 13)}`) }]));
                return path;
            };
            const blank = app.dir.join('blank-timeline.csv');
            writeFileSync(blank, `date,streams\n2026-07-10,1\n${'\n'.repeat(11 * 1024 * 1024)}`);
            const view = await preview(huge('one.zip'), huge('two.zip'), blank);
            expect(view.files.map((file) => [file.name, file.refusal?.type ?? null])).toEqual([
                ['one.zip', 'stats.too_large'],
                ['two.zip', 'stats.too_large'],
                ['blank-timeline.csv', 'stats.too_large'],
            ]);
            expect((await preview(blank)).files.map((file) => file.refusal)).toEqual([null]);
        });

        it('says when a file was already imported, and reads Excel FR dates day-first', async () => {
            await importFiles(samplePath(SAMPLE.songs28));
            const excel = app.dir.join('Jul-01-2026_Sep-28-2026_1.csv');
            writeFileSync(excel, readFileSync(samplePath(SAMPLE.instagram), 'utf8').replaceAll(',', ';'));
            const view = await preview(samplePath(SAMPLE.songs28), excel);
            expect(view.files[0]?.alreadyImportedOn).toBe('2026-10-01T07:00:00.000Z');
            expect(view.files[1]?.dayFirst).toBe(true);
        });
    });

    describe('import-stats', () => {
        it('imports several files in one command and reports what it wrote', async () => {
            const report = await importFiles(samplePath(SAMPLE.songs28), samplePath(SAMPLE.instagram), samplePath(SAMPLE.timeline));
            expect(report).toMatchObject({ files: 3, rows: 96, unmatched: 1 });
            expect(report.importIds).toHaveLength(3);
            expect(count(app, 'stat_imports')).toBe(3);
            expect(count(app, 'stat_rows')).toBe(96);
            expect(
                app.kernel.database.get('SELECT file_name, song_id FROM stat_imports WHERE format = :format', {
                    format: 's4a_song_timeline',
                }),
            ).toEqual({
                file_name: 'Sans Filet-timeline.csv',
                song_id: songs['sansFilet'],
            });
        });

        it('changes nothing when the same file is imported again, and a newer file replaces the figures instead of adding', async () => {
            await importFiles(samplePath(SAMPLE.instagram));
            expect(await importFiles(samplePath(SAMPLE.instagram))).toEqual({
                importIds: [],
                files: 0,
                rows: 0,
                unmatched: 0,
                postedNotTicked: 0,
            });
            app.clock.advance(60_000);
            await importFiles(samplePath(SAMPLE.instagramFr));
            const song = await studio.song(songs['rouge'] ?? '');
            expect(song.results?.platforms.find((platform) => platform.source === 'instagram')?.metrics.views).toBe(5123);
        });

        it('writes nothing when one file of the command fails, and asks for the song of a timeline', async () => {
            const view = await preview(samplePath(SAMPLE.songs28), samplePath(SAMPLE.instagram), samplePath(SAMPLE.timeline));
            const files = view.files.map((file) => request(file));
            const third = files[2];
            if (third === undefined) {
                throw new Error('No timeline');
            }
            expect(await app.invoke('import-stats', { files: [...files.slice(0, 2), { ...third, songId: null }] })).toEqual(
                failure('stats.song_needed', { name: 'Sans Filet-timeline.csv' }),
            );
            expect(
                await app.invoke('import-stats', { files: [...files.slice(0, 2), { ...third, path: samplePath(SAMPLE.playlists) }] }),
            ).toEqual(failure('stats.not_imported.playlists'));
            expect(count(app, 'stat_imports') + count(app, 'stat_rows')).toBe(0);
        });

        it('stores the base name and never the path, and applies Louis’s as-of day and period', async () => {
            const view = await preview(samplePath(SAMPLE.songs28));
            const file = view.files[0];
            if (file === undefined) {
                throw new Error('No file');
            }
            await app.data('import-stats', { files: [{ ...request(file), asOf: '2026-09-28', period: '7day' }] });
            expect(app.kernel.database.get('SELECT file_name, as_of, period FROM stat_imports')).toEqual({
                file_name: 'ExampleArtist-songs-28day.csv',
                as_of: '2026-09-28',
                period: '7day',
            });
            const stored = ['stat_imports', 'stat_rows'].map((table) => app.kernel.database.all(`SELECT * FROM ${table}`));
            expect(JSON.stringify(stored)).not.toContain(STATS_SAMPLES);
        });
    });

    describe('show-stats, matching and removal', () => {
        it('lists imports, unmatched rows with suggestions, posted-not-ticked posts, Spotify songs in creation order then unmatched titles, and coverage', async () => {
            await importFiles(samplePath(SAMPLE.songs28), samplePath(SAMPLE.instagram), samplePath(SAMPLE.youtubeTable));
            const view = await app.data('show-stats', {});
            expect(view.imports.map((entry) => [entry.format, entry.source, entry.rows])).toEqual([
                ['yt_table', 'youtube_shorts', 3],
                ['ig_posts', 'instagram', 7],
                ['s4a_songs', 'spotify', 5],
            ]);
            expect(view.unmatchedCount).toBe(view.unmatched.length);
            expect(unmatched(view, 'Quai').suggestions.songs).toEqual([]);
            expect(view.notVideoCount).toBe(1);
            expect(view.spotifySongs.map((entry) => [entry.label, entry.song === null, entry.periods[0]?.metrics.streams])).toEqual([
                ['Rouge Néon', false, 1903],
                ['Les Heures Creuses', false, 2462],
                ['Sans Filet', false, 2217],
                ['Cendres, encore', false, 2138],
                ['Quai "Nord"', true, 1317],
            ]);
            expect(view.coverage).toEqual([
                { source: 'spotify', from: null, to: null },
                { source: 'instagram', from: '2026-07-02', to: '2026-07-11' },
                { source: 'tiktok', from: null, to: null },
                { source: 'youtube_shorts', from: '2026-07-08', to: '2026-07-10' },
            ]);
            expect(view.postedNotTicked.length).toBeGreaterThan(0);
            expect(view.postedNotTicked.every((entry) => entry.post.status !== 'done')).toBe(true);
        });

        it('matches a row to a song and remembers it for every row of that key and every later import', async () => {
            await importFiles(samplePath(SAMPLE.songs28));
            const quai = await studio.createSong('Quai Nord');
            const row = unmatched(await app.data('show-stats', {}), 'Quai');
            const after = await app.data('match-stat-row', { rowId: row.id, to: { type: 'song', songId: quai } });
            expect(after.unmatched.find((candidate) => candidate.id === row.id)).toBeUndefined();
            await importFiles(samplePath(SAMPLE.songsAll));
            expect(
                app.kernel.database.all('SELECT match, song_id FROM stat_rows WHERE external_key = :key ORDER BY id', {
                    key: 'quai "nord"|2025-11-21',
                }),
            ).toEqual([
                { match: 'manual', song_id: quai },
                { match: 'alias', song_id: quai },
            ]);
            expect(
                (await studio.song(quai)).results?.spotify.map((entry) => [entry.period, entry.metrics.streams, entry.metrics.listeners]),
            ).toEqual([
                ['28day', 1317, 878],
                ['all', 14634, null],
            ]);
        });

        it('matches a row to a post, refuses a photo, ignores a row and unmatches it again', async () => {
            await importFiles(samplePath(SAMPLE.instagram));
            const carousel = app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE match = 'not_video'")?.id ?? '';
            const post = (await app.data('show-publishing', {})).posts[0]?.key ?? '';
            expect(await app.invoke('match-stat-row', { rowId: carousel, to: { type: 'post', key: post } })).toEqual(
                failure('stats.row_not_video'),
            );
            expect(await app.invoke('match-stat-row', { rowId: carousel, to: { type: 'post', key: 'r:1999-01-01' } })).toEqual(
                failure('shared.not_found.post', { id: 'r:1999-01-01' }),
            );
            const reel =
                app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE external_key = '18000000000000002'")?.id ?? '';
            await app.data('match-stat-row', { rowId: reel, to: { type: 'post', key: post } });
            expect(app.kernel.database.get('SELECT match, post_key FROM stat_rows WHERE id = :id', { id: reel })).toEqual({
                match: 'manual',
                post_key: post,
            });
            await app.data('match-stat-row', { rowId: reel, to: { type: 'ignore' } });
            expect((await app.data('show-stats', {})).ignoredCount).toBe(1);
            await app.data('unmatch-stat-row', { rowId: reel });
            expect(count(app, 'stat_aliases')).toBe(0);
            expect(app.kernel.database.get('SELECT match FROM stat_rows WHERE id = :id', { id: reel })).toEqual({ match: 'auto' });
            expect(await app.invoke('unmatch-stat-row', { rowId: '01J9ZQ3W4X5Y6Z7A8B9C0D0000' })).toEqual(
                failure('shared.not_found.stat_row', { id: '01J9ZQ3W4X5Y6Z7A8B9C0D0000' }),
            );
        });

        it('matches again the rows left unmatched after Louis ticks a post', async () => {
            await app.data('add-post', { day: '2026-10-20', songId: null, kind: 'blooper', title: 'Rehearsal', notes: null });
            const added = (await app.data('show-publishing', {})).posts.find((candidate) => candidate.title === 'Rehearsal')?.key ?? '';
            const today = app.dir.join('Oct-01-2026_Oct-01-2026_1.csv');
            writeFileSync(today, '"Post ID","Publish time","Post type",Views\n555,10/20/2026 12:00,IG reel,10\n');
            await importFiles(today);
            expect(app.kernel.database.get("SELECT match FROM stat_rows WHERE external_key = '555'")).toEqual({ match: 'none' });
            await app.data('set-post-status', { key: added, status: 'done' });
            await app.data('rematch-stat-rows', {});
            expect(app.kernel.database.get("SELECT match, post_key FROM stat_rows WHERE external_key = '555'")).toEqual({
                match: 'auto',
                post_key: added,
            });
        });

        it('removes imports with their rows, keeps the remembered matches, and lets the earlier snapshot count again', async () => {
            const first = await importFiles(samplePath(SAMPLE.instagram));
            const quai = await studio.createSong('Teaser');
            const row =
                app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE external_key = '18000000000000002'")?.id ?? '';
            await app.data('match-stat-row', { rowId: row, to: { type: 'song', songId: quai } });
            app.clock.advance(60_000);
            const second = await importFiles(samplePath(SAMPLE.instagramFr));
            expect((await studio.song(songs['rouge'] ?? '')).results?.platforms[0]?.metrics.views).toBe(5123);
            const view = await app.data('delete-stat-import', { importIds: second.importIds });
            expect(view.imports.map((entry) => entry.id)).toEqual(first.importIds);
            expect((await studio.song(songs['rouge'] ?? '')).results?.platforms[0]?.metrics.views).toBe(5120);
            expect(count(app, 'stat_aliases')).toBe(1);
            expect(await app.invoke('delete-stat-import', { importIds: second.importIds })).toEqual(
                failure('shared.not_found.stat_import', { id: second.importIds[0] }),
            );
        });

        it('deleting a song clears its matches and forgets its remembered matches, never a file', async () => {
            await importFiles(samplePath(SAMPLE.songs28));
            const extra = await studio.createSong('Quai Nord');
            await app.data('match-stat-row', {
                rowId: unmatched(await app.data('show-stats', {}), 'Quai').id,
                to: { type: 'song', songId: extra },
            });
            await app.data('delete-song', { id: extra });
            expect(count(app, 'stat_aliases')).toBe(0);
            expect(app.kernel.database.get("SELECT song_id FROM stat_rows WHERE external_key LIKE 'quai%'")).toEqual({ song_id: null });
        });
    });

    describe('results', () => {
        beforeEach(async () => {
            await importFiles(
                samplePath(SAMPLE.audience),
                samplePath(SAMPLE.songs28),
                samplePath(SAMPLE.instagram),
                samplePath(SAMPLE.tiktokContent),
                samplePath(SAMPLE.youtubeTable),
            );
        });

        it('shows a release’s Spotify sum, its first four weeks and its posts per platform', async () => {
            const release = await studio.release(ep);
            expect(release.results?.spotify.map((entry) => [entry.period, entry.metrics.streams, entry.sharedSongs])).toEqual([
                ['28day', 6817, []],
            ]);
            expect(release.results?.window).toEqual({
                streams: 4709,
                followersGained: 69,
                from: '2026-07-10',
                to: '2026-08-06',
                covered: true,
            });
            expect(release.results?.platforms.map((platform) => platform.source)).toContain('instagram');
            expect(release.plan.steps.find((step) => step.templateKey === 'promo_checkpoint')?.review).toBe(true);
            expect((await studio.release(single)).results?.spotify[0]?.metrics.streams).toBe(1903);
        });

        it('N10 Y9 counts an episode Louis gave a release’s song in the release’s social figures, like a rhythm post', async () => {
            app.clock.set('2026-04-01T09:00:00+02:00');
            const list = await app.data('create-series', {
                name: 'Gear',
                premise: null,
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 1,
                everyDays: 1,
                firstOn: '2026-07-10',
                state: 'active',
            });
            const gear = list.series.find((series) => series.name === 'Gear')?.id ?? '';
            app.walkTo('2026-10-01T09:00:00+02:00');
            const key = `e:${gear}:2026-07-11`;
            await app.data('edit-post', { key, songId: songs['heures'] ?? '', kind: null, title: null, notes: null });
            const episode = (await app.data('show-series-episodes', { seriesId: gear })).past.find((post) => post.key === key);
            expect(episode?.song?.id).toBe(songs['heures']);
            const instagram = async () =>
                (await studio.release(ep)).results?.platforms.find((platform) => platform.source === 'instagram')?.posts;
            expect(await instagram()).toBe(4);
            const reel =
                app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE external_key = '18000000000000007'")?.id ?? '';
            await app.data('match-stat-row', { rowId: reel, to: { type: 'post', key } });
            expect(await instagram()).toBe(5);
        });

        const matchedPosts = () =>
            app.kernel.database.all<{ row: string; post: string; blank: number }>(
                'SELECT s.id AS row, p.id AS post, p.blank FROM stat_rows s JOIN posts p ON p.slot = s.post_key OR p.id = s.post_key ORDER BY s.id',
            );
        const blankMatched = () => matchedPosts().filter((match) => match.blank === 1);
        const dailySeries = (firstOn: string) =>
            app.data('create-series', {
                name: 'Gear',
                premise: null,
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 1,
                everyDays: 1,
                firstOn,
                state: 'active',
            });

        it('N7 keeps matched posts when the clock goes back and a series covers their days', async () => {
            const instagram = async () =>
                (await studio.release(ep)).results?.platforms.find((platform) => platform.source === 'instagram')?.posts;
            const before = matchedPosts().map(({ row, post }) => ({ row, post }));
            const posts = await instagram();
            expect(before.length).toBeGreaterThan(0);
            const imported = blankMatched();
            app.clock.set('2026-04-01T09:00:00+02:00');
            await dailySeries('2026-07-10');
            app.walkTo('2026-10-01T09:00:00+02:00');
            expect(matchedPosts().map(({ row, post }) => ({ row, post }))).toEqual(before);
            expect(await instagram()).toBe(posts);
            expect(imported).toEqual([]);
        });

        it('N8 keeps an upcoming blank post matched by hand, with its day, song and kind', async () => {
            const key =
                app.kernel.database.get<{ slot: string }>(
                    "SELECT slot FROM posts WHERE blank = 1 AND slot LIKE 'r:%' AND day >= '2026-10-01' ORDER BY day LIMIT 1",
                )?.slot ?? '';
            const post = () =>
                app.kernel.database.get<Record<string, unknown>>(
                    'SELECT id, day, song_id, kind, status, title, series_id, blank FROM posts WHERE slot = :key',
                    { key },
                );
            const before = post();
            const reel =
                app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE external_key = '18000000000000007'")?.id ?? '';
            await app.data('match-stat-row', { rowId: reel, to: { type: 'post', key } });
            expect(post()).toEqual({ ...before, blank: 0 });
            await dailySeries('2026-10-01');
            expect(post()).toEqual({ ...before, blank: 0 });
        });

        it('N8 keeps the posts matched again by Match again and Unmatch', async () => {
            const blankAll = () => app.kernel.database.run('UPDATE posts SET blank = 1 WHERE slot IS NOT NULL');
            const row = matchedPosts()[0]?.row ?? '';
            blankAll();
            app.kernel.database.run("UPDATE stat_rows SET match = 'none', post_key = NULL, song_id = NULL WHERE post_key IS NOT NULL");
            await app.data('rematch-stat-rows', {});
            expect(matchedPosts().length).toBeGreaterThan(0);
            expect(blankMatched()).toEqual([]);
            blankAll();
            await app.data('unmatch-stat-row', { rowId: row });
            expect(matchedPosts().find((match) => match.row === row)?.blank).toBe(0);
        });

        it('shows a song’s results per platform and on Spotify', async () => {
            const song = await studio.song(songs['rouge'] ?? '');
            expect(song.results?.spotify).toEqual([
                { period: '28day', metrics: { saves: 101, streams: 1903, listeners: 1268 }, asOf: '2026-10-01', twice: false },
            ]);
            expect(song.results?.platforms.map((platform) => [platform.source, platform.metrics.views])).toEqual([
                ['instagram', 5120],
                ['tiktok', 8840],
                ['youtube_shorts', 2710],
            ]);
            expect((await studio.song(await studio.createSong('Nothing yet'))).results).toBeNull();
        });

        it('shows the promotion review of a release with each song’s state, figures and the coverage', async () => {
            const review = await app.data('show-promotion-review', { releaseId: ep });
            expect([review.day, review.reviewStep?.status, review.songs.map((entry) => entry.song.title)]).toEqual([
                '2026-10-02',
                'todo',
                ['Les Heures Creuses', 'Sans Filet', 'Cendres, encore'],
            ]);
            expect(review.songs[0]?.promotion.state).toBeDefined();
            expect(review.coverage.map((entry) => [entry.source, entry.covers])).toEqual([
                ['spotify', true],
                ['instagram', true],
                ['tiktok', true],
                ['youtube_shorts', true],
            ]);
            expect(await app.invoke('show-promotion-review', { releaseId: '01J9ZQ3W4X5Y6Z7A8B9C0D0000' })).toEqual(
                failure('shared.not_found.release', { id: '01J9ZQ3W4X5Y6Z7A8B9C0D0000' }),
            );
        });

        it('gives the overview, the months, the Spotify days and the release days, each with its as-of day', async () => {
            const view = await app.data('show-stats', {});
            expect(view.overview.social.map((entry) => entry.source)).toEqual(['instagram', 'tiktok', 'youtube_shorts']);
            expect(view.overview.social.every((entry) => entry.asOf !== '' && entry.now.videos >= 0)).toBe(true);
            expect(view.all?.platforms).toEqual(view.overview.social.map(({ source, asOf }) => ({ source, asOf })));
            for (const side of ['now', 'previous'] as const) {
                expect(view.all?.[side].videos).toBe(view.overview.social.reduce((total, entry) => total + entry[side].videos, 0));
                expect(view.all?.[side].engagement.videos).toBeLessThanOrEqual(view.all?.[side].interactions.videos ?? 0);
            }
            expect(view.all?.months.length).toBeGreaterThan(0);
            for (const month of view.all?.months ?? []) {
                expect(month.parts.reduce((total, part) => total + (part.views.total ?? 0), 0)).toBe(month.total.views.total ?? 0);
                expect(month.parts.reduce((total, part) => total + (part.interactions.total ?? 0), 0)).toBe(
                    month.total.interactions.total ?? 0,
                );
            }
            expect(view.overview.spotify?.asOf).toBe('2026-09-30');
            expect(view.progression.months.map((chart) => chart.source)).toEqual(['instagram', 'tiktok', 'youtube_shorts']);
            expect(view.progression.spotify?.releases).toEqual([
                { day: '2026-05-15', title: 'Rouge Néon' },
                { day: '2026-07-10', title: 'Les Heures Creuses' },
            ]);
        });

        it('counts every matched video once in By series, “No series” included, and follows a video to another series', async () => {
            const matched = async (source: string): Promise<number> =>
                (await app.data('show-stats', {})).videos.filter((video) => video.source === source).length;
            const counts = async (): Promise<Record<string, [string | null, number][]>> =>
                Object.fromEntries(
                    (await app.data('show-stats', {})).bySeries.map((table) => [
                        table.source,
                        table.rows.map((row): [string | null, number] => [row.name, row.videos]),
                    ]),
                );
            const reel =
                app.kernel.database.get<{ id: string }>("SELECT id FROM stat_rows WHERE external_key = '18000000000000002'")?.id ?? '';
            await app.data('match-stat-row', { rowId: reel, to: { type: 'song', songId: songs['rouge'] ?? '' } });
            for (const [source, rows] of Object.entries(await counts())) {
                expect(rows.reduce((total, row) => total + row[1], 0)).toBe(await matched(source));
                expect(rows.at(-1)?.[0]).toBeNull();
            }

            app.clock.set('2026-04-01T09:00:00+02:00');
            const create = async (name: string, firstOn: string): Promise<string> =>
                (
                    await app.data('create-series', {
                        name,
                        premise: null,
                        rules: null,
                        videos: [{ day: 1, kind: null }],
                        videosPerShoot: 1,
                        everyDays: 1,
                        firstOn,
                        state: 'active',
                    })
                ).series.find((series) => series.name === name)?.id ?? '';
            const gear = await create('Gear', '2026-07-10');
            const lyrics = await create('Lyrics', '2026-07-11');
            app.walkTo('2026-10-01T09:00:00+02:00');
            const unsorted = (await counts())['instagram']?.at(-1)?.[1] ?? 0;
            await app.data('match-stat-row', { rowId: reel, to: { type: 'post', key: `e:${gear}:2026-07-11` } });
            expect((await counts())['instagram']).toContainEqual(['Gear', 1]);
            expect((await counts())['instagram']?.at(-1)?.[1]).toBe(unsorted - 1);
            await app.data('match-stat-row', { rowId: reel, to: { type: 'post', key: `e:${lyrics}:2026-07-11` } });
            const after = (await counts())['instagram'] ?? [];
            expect(after).toContainEqual(['Lyrics', 1]);
            expect(after.map((row) => row[0])).not.toContain('Gear');
        });

        it('keeps a video’s figures once when a later file holds it again', async () => {
            const before = (await app.data('show-stats', {})).videos;
            app.clock.advance(60_000);
            await importFiles(samplePath(SAMPLE.instagramFr));
            const after = (await app.data('show-stats', {})).videos;
            const rouge = after.filter((video) => video.source === 'instagram' && video.song?.id === songs['rouge']);
            expect(rouge.map((video) => video.metrics.views)).toEqual([5123]);
            expect(after.filter((video) => video.source === 'tiktok')).toEqual(before.filter((video) => video.source === 'tiktok'));
        });

        it('gives By song the same columns and By kind only when two kinds have figures', async () => {
            const view = await app.data('show-stats', {});
            const instagram = view.bySong.find((table) => table.source === 'instagram');
            expect(instagram?.rows.map((row) => row.name)).toContain('Rouge Néon');
            expect(instagram?.rows[0]?.best?.song).toBeNull();
            const kinds = new Set(view.byKind.flatMap((table) => table.rows.map((row) => row.id)));
            expect(kinds.size === 0 || kinds.size > 1).toBe(true);
            for (const row of view.byKind.flatMap((table) => table.rows)) {
                expect(row.views.median === null).toBe(row.views.videos < 3);
            }
        });
    });

    describe('choose-paths and the data', () => {
        it('opens a stats-files dialog from main', async () => {
            app.native.dialogs.answerOpen([samplePath(SAMPLE.songs28)]);
            expect(await app.data('choose-paths', { purpose: 'stats-files' })).toEqual({
                canceled: false,
                paths: [samplePath(SAMPLE.songs28)],
            });
            expect(app.native.dialogs.opened).toEqual(['stats-files']);
        });

        it('exports the stats tables with the data (B7)', async () => {
            await importFiles(samplePath(SAMPLE.songs28));
            await app.data('match-stat-row', { rowId: unmatched(await app.data('show-stats', {}), 'Quai').id, to: { type: 'ignore' } });
            const path = join(app.dir.path, 'export.json');
            app.native.dialogs.answerSave(path);
            await app.data('export-data', {});
            const tables = (JSON.parse(readFileSync(path, 'utf8')) as { tables: Record<string, unknown[]> }).tables;
            expect([tables['stat_imports']?.length, tables['stat_rows']?.length, tables['stat_aliases']?.length]).toEqual([1, 5, 1]);
        });
    });
});
