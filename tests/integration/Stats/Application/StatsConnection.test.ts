import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StatsConnectionView } from '../../../../src/contract/views';
import { FakeInstagram, type FakeReel } from '../../../support/FakeInstagram';
import { SAMPLE, samplePath } from '../../../support/StatsFixtures';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const reel = (id: string, views: number, over: Partial<FakeReel> = {}): FakeReel => ({
    id,
    caption: `Reel ${id}`,
    timestamp: '2026-09-20T23:30:00+0000',
    figures: { views, reach: 8, likes: 3, comments: 2, shares: 1, saved: 1 },
    ...over,
});

describe('Instagram connection', () => {
    let fake: FakeInstagram;
    let app: TestKernel;
    let instagramUrl: string;

    const connection = async (): Promise<StatsConnectionView | undefined> => (await app.data('show-stats', {})).connections[0];

    const settled = async (): Promise<void> => {
        for (let tries = 0; tries < 200; tries += 1) {
            if (!app.kernel.handlers.refreshStats.isRunning('instagram')) {
                return;
            }
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        throw new Error('The refresh never ended');
    };

    const connect = async (token = 'good-token'): Promise<void> => {
        await app.data('connect-stats', { token });
        await settled();
    };

    const update = async (): Promise<void> => {
        await app.data('update-stats', {});
    };

    const fetched = async (): Promise<[string | null, number | null, number | null][]> =>
        (await app.data('show-stats', {})).unmatched.map((row) => [row.label, row.metrics.views ?? null, row.metrics.reach ?? null]);

    const importPosts = async () => {
        const view = await app.data('preview-stats-import', { paths: [samplePath(SAMPLE.instagram)] });
        const [file] = view.files;
        const report = await app.data('import-stats', {
            files: [{ path: file?.path ?? '', entry: null, asOf: file?.asOf ?? '', period: null, songId: null }],
        });
        return { file, report };
    };

    beforeEach(async () => {
        fake = new FakeInstagram();
        instagramUrl = await fake.start();
        app = TestKernel.boot({ now: '2026-10-01T09:00:00+02:00', instagramUrl });
        fake.reels = [reel('a', 10), reel('b', 20)];
    });

    afterEach(async () => {
        app.close();
        await fake.stop();
    });

    it('sends nothing with no connection, and saves no refused token', async () => {
        await app.kernel.handlers.refreshStats.refreshDue();
        await update();
        expect(fake.received).toEqual([]);
        const answer = await app.invoke('connect-stats', { token: 'bad-token' });
        expect(answer.ok ? null : answer.error.type).toBe('stats.platform_refused');
        expect((await connection())?.state).toBe('disconnected');
    });

    it('fetches every page, updates without adding lines, and reads the time where the computer is', async () => {
        fake.pageSize = 1;
        await connect();
        expect(await fetched()).toHaveLength(2);
        fake.reels = [reel('a', 15), reel('b', 20, { figures: null }), reel('c', 1, { figures: { views: 1 } })];
        await update();
        expect((await fetched()).sort()).toEqual([
            ['Reel a', 15, 8],
            ['Reel b', null, null],
            ['Reel c', 1, null],
        ]);
        const view = await app.data('show-stats', {});
        expect(view.imports.map((entry) => [entry.format, entry.rows])).toEqual([['ig_fetched', 3]]);
        expect(view.unmatched[0]?.day).toBe('2026-09-21');
        expect((await connection())?.reels).toBe(3);
    });

    it('changes nothing when a refresh stops halfway, waits an hour, and stops after a refusal', async () => {
        await connect();
        const before = await fetched();
        const lastUpdate = (await connection())?.lastUpdateAt;
        app.clock.set('2026-10-02T09:00:00+02:00');
        fake.faults.set('/b/insights', 'drop');
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(await fetched()).toEqual(before);
        expect(await connection()).toMatchObject({ error: 'offline', lastUpdateAt: lastUpdate });
        const sent = fake.received.length;
        app.clock.advance(30 * 60_000);
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(fake.received).toHaveLength(sent);
        fake.faults.set('/b/insights', { status: 429 });
        await update();
        expect((await connection())?.error).toBe('limit');
        fake.faults.clear();
        fake.valid.clear();
        await update();
        expect(await connection()).toMatchObject({ state: 'needs_token', error: 'refused' });
        const afterRefusal = fake.received.length;
        app.clock.set('2026-10-05T09:00:00+02:00');
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(fake.received).toHaveLength(afterRefusal);
    });

    it('refreshes once a calendar day and renews the token a day after it was saved', async () => {
        await connect();
        const sent = fake.received.length;
        app.clock.set('2026-10-01T23:00:00+02:00');
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(fake.received).toHaveLength(sent);
        app.clock.set('2026-10-02T09:01:00+02:00');
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(fake.received.slice(sent).map((entry) => entry.path)).toContain('/refresh_access_token');
        expect(fake.received.at(-1)?.authorization).toBe('Bearer renewed-token');
    });

    it('lets fetched figures win over files until removed, and announces nothing for the set aside rows', async () => {
        await connect();
        const { file, report } = await importPosts();
        expect(file).toMatchObject({ setAside: true, counts: { unmatched: 0 } });
        expect(report).toMatchObject({ unmatched: 0, postedNotTicked: 0 });
        let view = await app.data('rematch-stat-rows', {});
        expect(view.unmatchedCount).toBe(2);
        const set = view.imports.find((entry) => entry.format === 'ig_fetched');
        view = await app.data('delete-stat-import', { importIds: [set?.id ?? ''] });
        expect(view.imports.map((entry) => entry.setAside)).toEqual([false]);
        expect(view.unmatchedCount).toBeGreaterThan(2);
    });

    it('keeps the figures of the files when the account has no reel', async () => {
        fake.reels = [];
        await importPosts();
        const before = (await app.data('show-stats', {})).unmatchedCount;
        await connect();
        expect((await app.data('show-stats', {})).unmatchedCount).toBe(before);
        expect((await connection())?.reels).toBe(0);
    });

    it('keeps a choice made by hand', async () => {
        await connect();
        const [row] = (await app.data('show-stats', {})).unmatched;
        await app.data('match-stat-row', { rowId: row?.id ?? '', to: { type: 'ignore' } });
        await update();
        expect((await app.data('show-stats', {})).ignoredCount).toBe(1);
    });

    it('drops the answer of a refresh when disconnected meanwhile, without blocking other commands', async () => {
        await connect();
        await app.data('delete-stat-import', {
            importIds: (await app.data('show-stats', {})).imports.map((entry) => entry.id),
        });
        let release = (): void => undefined;
        fake.hold = new Promise((resolve) => {
            release = resolve;
        });
        const running = app.data('update-stats', {});
        await app.data('disconnect-stats', { platform: 'instagram' });
        release();
        await running;
        expect((await app.data('show-stats', {})).imports).toEqual([]);
    });

    it('keeps the token out of exports, answers and logs', async () => {
        await connect();
        const path = join(app.dir.path, 'export.json');
        app.native.dialogs.answerSave(path);
        await app.data('export-data', {});
        const settings = await app.data('show-settings', {});
        for (const text of [readFileSync(path, 'utf8'), JSON.stringify(settings), JSON.stringify(app.logger)]) {
            expect(text).not.toContain('good-token');
            expect(text).not.toContain(Buffer.from('good-token').toString('base64'));
        }
    });

    const held = (): (() => void) => {
        let release = (): void => undefined;
        fake.hold = new Promise((resolve) => {
            release = resolve;
        });
        return () => {
            fake.hold = null;
            release();
        };
    };

    const arrived = async (count: number): Promise<void> => {
        while (fake.received.length < count) {
            await new Promise((resolve) => setTimeout(resolve, 5));
        }
    };

    it('sends nothing more once disconnected, and a token check in flight does not undo it', async () => {
        await connect();
        let release = held();
        let sent = fake.received.length;
        const running = app.data('update-stats', {});
        await arrived(sent + 1);
        await app.data('disconnect-stats', { platform: 'instagram' });
        release();
        await running;
        expect(fake.received).toHaveLength(sent + 1);
        await connect();
        release = held();
        sent = fake.received.length;
        const checking = app.data('connect-stats', { token: 'good-token' });
        await arrived(sent + 1);
        await app.data('disconnect-stats', { platform: 'instagram' });
        release();
        await checking;
        expect((await connection())?.state).toBe('disconnected');
    });

    it('starts no second refresh, and quitting during one raises nothing', async () => {
        await connect();
        const release = held();
        const sent = fake.received.length;
        const first = app.invoke('update-stats', {});
        await arrived(sent + 1);
        await app.data('update-stats', {});
        expect(fake.received).toHaveLength(sent + 1);
        app.kernel.handlers.refreshStats.stop();
        release();
        expect((await first).ok).toBe(true);
    });

    it('renews from 30 days before the end, survives a failed renewal and asks for a token on a refused one', async () => {
        await connect();
        app.clock.set('2026-10-02T10:00:00+02:00');
        await update();
        const renewals = (): number => fake.received.filter((entry) => entry.path === '/refresh_access_token').length;
        app.clock.set('2026-10-31T09:00:00+01:00');
        await update();
        expect(renewals()).toBe(1);
        fake.faults.set('/refresh_access_token', { status: 500 });
        app.clock.set('2026-11-02T09:00:00+01:00');
        await update();
        expect(renewals()).toBe(2);
        expect(await connection()).toMatchObject({ state: 'connected', error: null });
        fake.faults.set('/refresh_access_token', { status: 401 });
        await update();
        expect((await connection())?.state).toBe('needs_token');
    });

    it('saves an unmatch on the set aside row that shares its id', async () => {
        await importPosts();
        const [first] = (await app.data('show-stats', {})).unmatched;
        await app.data('delete-stat-import', {
            importIds: (await app.data('show-stats', {})).imports.map((entry) => entry.id),
        });
        const { file } = await importPosts();
        const ids = readFileSync(file?.path ?? '', 'utf8').match(/\b\d{15,}\b/gu) ?? [];
        fake.reels = [...new Set(ids)].map((id) => reel(id, 1));
        await connect();
        const [row] = (await app.data('show-stats', {})).unmatched;
        expect(first).toBeDefined();
        await app.data('match-stat-row', { rowId: row?.id ?? '', to: { type: 'ignore' } });
        await app.data('unmatch-stat-row', { rowId: row?.id ?? '' });
        const set = (await app.data('show-stats', {})).imports.find((entry) => entry.format === 'ig_fetched');
        await app.data('delete-stat-import', { importIds: [set?.id ?? ''] });
        expect((await app.data('show-stats', {})).ignoredCount).toBe(0);
    });

    it('does not echo a malformed token', async () => {
        const answer = await app.invoke('connect-stats', { token: 'IGAA secret token' });
        expect(answer.ok).toBe(false);
        expect(JSON.stringify(answer)).not.toContain('secret');
    });

    it('counts a reel once under another id, and never lets a hidden file row take its post', async () => {
        app.close();
        app = TestKernel.boot({ now: '2026-04-01T09:00:00+02:00', instagramUrl });
        const studio = new Studio(app);
        const ep = await studio.createRelease('Les Heures Creuses', 'ep', '2026-07-10');
        await studio.addSongs(ep, ['Les Heures Creuses']);
        app.walkTo('2026-10-01T09:00:00+02:00');
        fake.reels = [reel('other-id', 9999, { caption: 'OUT NOW — Les Heures Creuses (EP)', timestamp: '2026-07-10T09:05:00+0200' })];
        const posted = async () => (await app.data('show-stats', {})).postedNotTicked.map((entry) => entry.post.key);

        await importPosts();
        const fromFile = await posted();
        expect(fromFile.length).toBeGreaterThan(0);
        await connect();
        const fromFetched = await posted();
        expect(fromFetched).toHaveLength(1);
        expect(fromFile).toContain(fromFetched[0]);
        await app.data('rematch-stat-rows', {});
        expect(await posted()).toEqual(fromFetched);

        const imports = async () => (await app.data('show-stats', {})).imports;
        await app.data('delete-stat-import', { importIds: (await imports()).map((entry) => entry.id) });
        await update();
        await importPosts();
        expect(await posted()).toEqual(fromFetched);
        const set = (await imports()).find((entry) => entry.format === 'ig_fetched');
        await app.data('delete-stat-import', { importIds: [set?.id ?? ''] });
        expect(await posted()).toContain(fromFetched[0]);
    });
});
