import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StatsConnectionView } from '../../../../src/contract/views';
import { FakeInstagram, type FakeReel } from '../../../support/FakeInstagram';
import { SAMPLE, samplePath } from '../../../support/StatsFixtures';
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
        app = TestKernel.boot({ now: '2026-10-01T09:00:00+02:00', instagramUrl: await fake.start() });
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
        await app.data('disconnect-stats', {});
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
});
