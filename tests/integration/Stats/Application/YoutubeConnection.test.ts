import { request } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StatsConnectionView } from '../../../../src/contract/views';
import { FakeGoogle, type FakeVideo } from '../../../support/FakeGoogle';
import { FakeInstagram } from '../../../support/FakeInstagram';
import { SAMPLE, samplePath } from '../../../support/StatsFixtures';
import { TestKernel } from '../../../support/TestKernel';

const video = (id: string, over: Partial<FakeVideo> = {}): FakeVideo => ({
    id,
    title: `Short ${id}`,
    publishedAt: '2026-09-20T23:30:00Z',
    figures: { views: 10, estimatedMinutesWatched: 30, likes: 3, comments: 2, shares: 1, subscribersGained: 4 },
    ...over,
});

const client = { id: 'client-id', secret: 'client-secret' };

describe('YouTube connection', () => {
    let fake: FakeGoogle;
    let app: TestKernel;
    let googleUrl: string;

    const youtube = async (): Promise<StatsConnectionView | undefined> =>
        (await app.data('show-stats', {})).connections.find((entry) => entry.platform === 'youtube_shorts');

    const settled = async (): Promise<void> => {
        await vi.waitFor(async () => {
            const view = await youtube();
            expect([view?.waiting, view?.running]).toEqual([false, false]);
        });
    };

    const begin = async (): Promise<{ redirect: string; state: string }> => {
        await app.data('start-stats-sign-in', { platform: 'youtube_shorts', client });
        const consent = new URL(app.native.shell.urls.at(-1) ?? '');
        return { redirect: consent.searchParams.get('redirect_uri') ?? '', state: consent.searchParams.get('state') ?? '' };
    };

    const connect = async (): Promise<void> => {
        const { redirect, state } = await begin();
        await fetch(`${redirect}?code=the-code&state=${state}`);
        await settled();
    };

    const update = async (): Promise<void> => {
        await app.data('update-stats', {});
    };

    const rows = async () => (await app.data('show-stats', {})).unmatched;

    beforeEach(async () => {
        fake = new FakeGoogle();
        googleUrl = await fake.start();
        app = TestKernel.boot({ now: '2026-10-01T09:00:00+02:00', googleUrl });
        fake.videos = [video('a')];
    });

    afterEach(async () => {
        app.close();
        await fake.stop();
    });

    it('sends nothing and opens nothing with no connection', async () => {
        await app.kernel.handlers.refreshStats.refreshDue();
        await update();
        expect(fake.received).toEqual([]);
        expect(app.native.shell.urls).toEqual([]);
    });

    it('connects, keeps only public Shorts with their figures, and tells the window no secret', async () => {
        fake.videos = [
            video('a'),
            video('long', { duration: 'PT10M' }),
            video('flat', { creatorContentType: 'videoOnDemand' }),
            video('private', { privacy: 'private' }),
            video('recent', { publishedAt: '2026-09-29T10:00:00Z', creatorContentType: null }),
            video('old', { creatorContentType: null }),
        ];
        await connect();
        const found = await rows();
        expect(found.map((row) => [row.label, row.metrics.views ?? null, row.metrics.watch_hours ?? null]).sort()).toEqual([
            ['Short a', 10, 0.5],
            ['Short recent', null, null],
        ]);
        expect(found.find((row) => row.label === 'Short a')?.day).toBe('2026-09-21');
        expect((await youtube())?.reels).toBe(2);
        const answers = JSON.stringify([await app.data('show-stats', {}), await app.data('show-settings', {})]);
        for (const secret of ['client-secret', 'renewal', 'the-code']) {
            expect(answers).not.toContain(secret);
            expect(JSON.stringify(app.logger)).not.toContain(secret);
        }
        expect(fake.received.filter((call) => call.method !== 'GET').every((call) => call.path === '/token')).toBe(true);
    });

    it('refuses stray answers, ends on a refusal, then listens no more', async () => {
        const { redirect, state } = await begin();
        for (const stray of [`${redirect}?code=x&state=wrong`, `${redirect}?code=x`, `${redirect}/other?code=x&state=${state}`]) {
            expect((await fetch(stray)).status).toBe(400);
        }
        expect((await fetch(`${redirect}?code=x&state=${state}`, { method: 'POST' })).status).toBe(400);
        expect((await youtube())?.waiting).toBe(true);
        await app.data('start-stats-sign-in', { platform: 'youtube_shorts', client });
        expect(app.native.shell.urls).toHaveLength(1);
        const page = await (await fetch(`${redirect}?error=access_denied&state=${state}`)).text();
        expect(page).toContain('Nothing was connected');
        await settled();
        expect(await youtube()).toMatchObject({ state: 'disconnected', signInError: 'refused' });
        await expect(fetch(`${redirect}?code=x&state=${state}`)).rejects.toThrow();
        expect(fake.received).toEqual([]);
    });

    it('stops listening on cancel, on quit and after 5 minutes', async () => {
        const cancelled = await begin();
        await app.data('cancel-stats-sign-in', { platform: 'youtube_shorts' });
        await expect(fetch(cancelled.redirect)).rejects.toThrow();
        expect(await youtube()).toMatchObject({ waiting: false, signInError: null });

        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const late = await begin();
        await vi.advanceTimersByTimeAsync(5 * 60_000);
        vi.useRealTimers();
        await settled();
        expect((await youtube())?.signInError).toBe('timeout');
        await expect(fetch(late.redirect)).rejects.toThrow();

        const quit = await begin();
        app.kernel.handlers.signInStats.youtube_shorts.stop();
        await expect(fetch(quit.redirect)).rejects.toThrow();
    });

    it.each([
        [
            'permission',
            () => {
                fake.scope = 'https://www.googleapis.com/auth/youtube.readonly';
            },
        ],
        ['client', () => fake.faults.set('/token', { status: 401, error: 'invalid_client' })],
        ['api_off', () => fake.faults.set('/v2/reports', { status: 403, reason: 'accessNotConfigured' })],
        [
            'no_channel',
            () => {
                fake.channel = false;
            },
        ],
    ])('saves nothing and says why: %s', async (failure, arrange) => {
        arrange();
        await connect();
        expect(await youtube()).toMatchObject({ state: 'disconnected', signInError: failure });
    });

    it('keeps the figures when a refresh fails, and asks to connect again only on a refusal', async () => {
        await connect();
        for (const [path, fault, error] of [
            ['/v2/reports', { status: 403, reason: 'forbidden' }, 'incomplete'],
            ['/youtube/v3/videos', { status: 403, reason: 'quotaExceeded' }, 'limit'],
        ] as const) {
            fake.faults.set(path, fault);
            await update();
            expect(await youtube()).toMatchObject({ state: 'connected', error });
            expect((await rows()).map((row) => row.metrics.views)).toEqual([10]);
            fake.faults.clear();
        }
        fake.faults.set('/token', { status: 400, error: 'invalid_grant' });
        await update();
        expect(await youtube()).toMatchObject({ state: 'needs_token', error: 'refused' });
        const sent = fake.received.length;
        await update();
        expect(fake.received).toHaveLength(sent);
        fake.faults.clear();
        await app.data('start-stats-sign-in', { platform: 'youtube_shorts', client: null });
        expect(new URL(app.native.shell.urls.at(-1) ?? '').searchParams.get('client_id')).toBe('client-id');
    });

    it('reads more videos than a page and more Shorts than a report holds', async () => {
        fake.videos = Array.from({ length: 201 }, (_, index) => video(`v${String(index)}`));
        fake.videos[0] = video('v0', { figures: { views: 10, estimatedMinutesWatched: 30 } });
        await connect();
        expect((await youtube())?.reels).toBe(201);
        const stored = app.kernel.database
            .all<{ label: string; metrics: string }>('SELECT label, metrics FROM stat_rows')
            .map((row) => ({ label: row.label, metrics: JSON.parse(row.metrics) as Record<string, number> }));
        expect(stored.filter((row) => row.metrics['views'] === 10)).toHaveLength(201);
        const partial = stored.find((row) => row.label === 'Short v0')?.metrics;
        expect([partial?.['likes'] ?? null, partial?.['watch_hours']]).toEqual([null, 0.5]);
    });

    const otherHost = (address: string): Promise<number | undefined> =>
        new Promise((resolve, reject) => {
            request(address, { headers: { Host: 'evil.test' } }, (response) => {
                response.resume();
                resolve(response.statusCode);
            })
                .on('error', reject)
                .end();
        });

    it('refuses an answer sent to another host', async () => {
        const { redirect, state } = await begin();
        expect(await otherHost(`${redirect}?code=x&state=${state}`)).toBe(400);
        expect((await youtube())?.waiting).toBe(true);
    });

    it.each([
        ['browser', () => vi.spyOn(app.native.shell, 'openUrl').mockRejectedValueOnce(new Error('No browser'))],
        ['unreachable', () => fake.faults.set('/token', { status: 500 })],
    ])('leaves an earlier connection as it was: %s', async (failure, arrange) => {
        await connect();
        const stored = () => app.kernel.database.get("SELECT * FROM stats_connections WHERE platform = 'youtube_shorts'");
        const before = stored();
        arrange();
        if (failure === 'browser') {
            await begin();
            await settled();
        } else {
            await connect();
        }
        expect((await youtube())?.signInError).toBe(failure);
        expect(stored()).toEqual(before);
    });

    it('shows the browser page in the language of the app', async () => {
        app.close();
        app = TestKernel.boot({ now: '2026-10-01T09:00:00+02:00', systemLanguages: ['fr-FR'] });
        const { redirect, state } = await begin();
        const page = await (await fetch(`${redirect}?error=access_denied&state=${state}`)).text();
        expect(page).toContain('<html lang="fr">');
        expect(page).toContain('Rien n’a été connecté');
    });

    it('refreshes and disconnects one platform without touching the other', async () => {
        const instagram = new FakeInstagram();
        instagram.reels = [{ id: 'r', caption: 'Reel r', timestamp: '2026-09-20T12:00:00+0000', figures: { views: 5 } }];
        app.close();
        app = TestKernel.boot({
            now: '2026-10-01T09:00:00+02:00',
            googleUrl,
            instagramUrl: await instagram.start(),
        });
        const view = async (platform: string) =>
            (await app.data('show-stats', {})).connections.find((entry) => entry.platform === platform);
        const idle = async (): Promise<void> => {
            await vi.waitFor(async () => {
                expect((await view('instagram'))?.running).toBe(false);
            });
        };
        await connect();
        await app.data('connect-stats', { token: 'good-token' });
        await idle();
        const first = (await view('instagram'))?.lastUpdateAt;

        app.clock.advance(86_400_000);
        fake.faults.set('/token', { status: 400, error: 'invalid_grant' });
        await app.kernel.handlers.refreshStats.refreshDue();
        expect(await view('youtube_shorts')).toMatchObject({ state: 'needs_token', error: 'refused' });
        const second = (await view('instagram'))?.lastUpdateAt;
        expect(second).not.toBe(first);
        expect(await view('instagram')).toMatchObject({ state: 'connected', error: null });

        fake.faults.clear();
        await connect();
        app.clock.advance(60_000);
        let release = (): void => undefined;
        instagram.hold = new Promise((resolve) => {
            release = resolve;
        });
        const running = update();
        await vi.waitFor(async () => {
            expect(await view('youtube_shorts')).toMatchObject({ running: false, lastUpdateAt: app.clock.now().toString() });
        });
        expect(await view('instagram')).toMatchObject({ running: true, lastUpdateAt: second });
        await app.data('disconnect-stats', { platform: 'youtube_shorts' });
        expect(await view('instagram')).toMatchObject({ running: true, state: 'connected' });
        release();
        await running;
        expect((await view('instagram'))?.lastUpdateAt).not.toBe(second);
        expect(await view('instagram')).toMatchObject({ error: null });
        expect((await app.data('show-stats', {})).imports.map((entry) => entry.format).sort()).toEqual(['ig_fetched', 'yt_fetched']);
        await instagram.stop();
    });

    it('succeeds with no video, and forgets the connection on disconnect', async () => {
        fake.videos = [];
        fake.faults.set('/youtube/v3/playlistItems', { status: 404, reason: 'playlistNotFound' });
        await connect();
        expect(await youtube()).toMatchObject({ state: 'connected', reels: 0, error: null });
        await app.data('disconnect-stats', { platform: 'youtube_shorts' });
        const sent = fake.received.length;
        await update();
        expect(fake.received).toHaveLength(sent);
        expect((await youtube())?.state).toBe('disconnected');
    });

    it('counts a Short imported from a file once and keeps its match', async () => {
        const preview = await app.data('preview-stats-import', { paths: [samplePath(SAMPLE.youtubeTable)] });
        const [file] = preview.files;
        await app.data('import-stats', {
            files: [{ path: file?.path ?? '', entry: null, asOf: file?.asOf ?? '', period: null, songId: null }],
        });
        const [row] = (await rows()).filter((entry) => entry.label?.startsWith('OUT NOW'));
        await app.data('match-stat-row', { rowId: row?.id ?? '', to: { type: 'ignore' } });
        fake.videos = [video('EXAMPLEyt003')];
        await connect();
        const view = await app.data('show-stats', {});
        expect(view.ignoredCount).toBe(1);
        expect(view.unmatchedCount).toBe(0);
    });

    it('keeps the renewal token Google replaces before going on', async () => {
        await connect();
        fake.rotated = 'renewal-2';
        await update();
        fake.rotated = null;
        await update();
        const sent = fake.received.filter((call) => call.path === '/token').map((call) => call.form.get('refresh_token'));
        expect(sent.at(-1)).toBe('renewal-2');
    });
});
