import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StatsConnectionView } from '../../../../src/contract/views';
import { FakeTiktok, type FakeTiktokVideo } from '../../../support/FakeTiktok';
import { SAMPLE, samplePath } from '../../../support/StatsFixtures';
import { TestKernel } from '../../../support/TestKernel';

const video = (id: string, over: Partial<FakeTiktokVideo> = {}): FakeTiktokVideo => ({
    id,
    video_description: `Video ${id}`,
    create_time: Date.parse('2026-09-20T23:30:00Z') / 1000,
    duration: 30,
    view_count: 10,
    like_count: 3,
    comment_count: 2,
    share_count: 1,
    ...over,
});

const client = { id: 'client-key', secret: 'client-secret' };
const TOKEN = '/v2/oauth/token/';
const LIST = '/v2/video/list/';

describe('TikTok connection', () => {
    let fake: FakeTiktok;
    let app: TestKernel;

    const view = async (platform = 'tiktok'): Promise<StatsConnectionView | undefined> =>
        (await app.data('show-stats', {})).connections.find((entry) => entry.platform === platform);

    const settled = async (): Promise<void> => {
        await vi.waitFor(async () => {
            const current = await view();
            expect([current?.waiting, current?.running]).toEqual([false, false]);
        });
    };

    const begin = async (): Promise<URL> => {
        await app.data('start-stats-sign-in', { platform: 'tiktok', client });
        return new URL(app.native.shell.urls.at(-1) ?? '');
    };

    const connect = async (): Promise<URL> => {
        const consent = await begin();
        const redirect = consent.searchParams.get('redirect_uri') ?? '';
        await fetch(`${redirect}?code=the-code&state=${consent.searchParams.get('state') ?? ''}`);
        await settled();
        return consent;
    };

    const update = async (): Promise<void> => {
        await app.data('update-stats', {});
    };

    const stored = () =>
        app.kernel.database
            .all<{ label: string; day: string; metrics: string }>('SELECT label, day, metrics FROM stat_rows')
            .map((row) => ({ ...row, metrics: JSON.parse(row.metrics) as Record<string, number> }));

    beforeEach(async () => {
        fake = new FakeTiktok();
        app = TestKernel.boot({ now: '2026-10-01T09:00:00+02:00', tiktokUrl: await fake.start() });
        fake.videos = [video('1')];
    });

    afterEach(async () => {
        app.close();
        await fake.stop();
    });

    it('sends nothing with no connection', async () => {
        await app.kernel.handlers.refreshStats.refreshDue();
        await update();
        expect(fake.received).toEqual([]);
    });

    it('asks for video.list alone with a hexadecimal challenge and tells the window no secret', async () => {
        const consent = await connect();
        const [exchange] = fake.received;
        const form = new URLSearchParams(exchange?.body);
        expect(consent.searchParams.get('scope')).toBe('video.list');
        expect(consent.searchParams.get('client_key')).toBe('client-key');
        expect(consent.searchParams.get('code_challenge')).toBe(
            createHash('sha256')
                .update(form.get('code_verifier') ?? '')
                .digest('hex'),
        );
        expect(form.get('redirect_uri')).toBe(consent.searchParams.get('redirect_uri'));
        expect(form.get('redirect_uri')).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/oauth-callback$/u);
        expect(fake.received.find((call) => call.path === LIST)?.query.get('fields')).not.toContain('share_url');
        expect(await view()).toMatchObject({ state: 'connected', reels: 1, error: null });
        expect(stored()).toEqual([
            {
                label: 'Video 1',
                day: '2026-09-21',
                metrics: expect.objectContaining({ views: 10, likes: 3, comments: 2, shares: 1, duration_seconds: 30 }) as unknown,
            },
        ]);
        const answers = JSON.stringify([await app.data('show-stats', {}), await app.data('show-settings', {})]);
        for (const secret of ['client-key', 'client-secret', 'renewal', 'the-code']) {
            expect(answers).not.toContain(secret);
            expect(JSON.stringify(app.logger)).not.toContain(secret);
        }
    });

    it('reads every page and leaves a missing figure unknown', async () => {
        fake.videos = Array.from({ length: 45 }, (_, index) => video(String(index)));
        fake.videos[0] = { id: '0', create_time: 1_790_000_000 };
        await connect();
        expect((await view())?.reels).toBe(45);
        expect(stored().filter((row) => row.metrics['views'] === 10)).toHaveLength(44);
    });

    it('keeps the last figures on a repeated cursor or a failed later page', async () => {
        fake.videos = Array.from({ length: 45 }, (_, index) => video(String(index)));
        await connect();
        fake.videos = fake.videos.map((entry) => ({ ...entry, view_count: 99 }));
        fake.repeatCursor = true;
        await update();
        expect(await view()).toMatchObject({ state: 'connected', error: 'incomplete' });
        fake.repeatCursor = false;
        fake.failPage = 20;
        await update();
        expect(await view()).toMatchObject({ state: 'connected', error: 'incomplete' });
        expect(stored().filter((row) => row.metrics['views'] === 10)).toHaveLength(45);
    });

    it('keeps the replaced renewal token even when the list then fails', async () => {
        await connect();
        fake.rotated = 'renewal-2';
        fake.faults.set(LIST, { status: 429, error: 'rate_limit_exceeded' });
        await update();
        expect((await view())?.error).toBe('limit');
        fake.rotated = null;
        await update();
        const sent = fake.received.filter((call) => call.path === TOKEN).at(-1);
        expect(new URLSearchParams(sent?.body).get('refresh_token')).toBe('renewal-2');
    });

    it('asks to connect again only on a refusal, whatever the status, and reuses the key', async () => {
        await connect();
        fake.faults.set(TOKEN, { status: 200, error: 'invalid_grant' });
        await update();
        expect(await view()).toMatchObject({ state: 'needs_token', error: 'refused' });
        fake.faults.clear();
        await app.data('start-stats-sign-in', { platform: 'tiktok', client: null });
        expect(new URL(app.native.shell.urls.at(-1) ?? '').searchParams.get('client_key')).toBe('client-key');
    });

    it.each([
        ['client', () => fake.faults.set(TOKEN, { status: 200, error: 'invalid_client' })],
        ['unreachable', () => fake.faults.set(TOKEN, { status: 500, error: 'server_error' })],
        [
            'permission',
            () => {
                fake.scope = 'user.info.basic';
            },
        ],
    ])('saves nothing and says why: %s', async (failure, arrange) => {
        arrange();
        await connect();
        expect(await view()).toMatchObject({ state: 'disconnected', signInError: failure });
    });

    it('keeps each platform’s waiting state and failure to itself', async () => {
        await begin();
        await app.data('start-stats-sign-in', { platform: 'youtube_shorts', client });
        await app.data('cancel-stats-sign-in', { platform: 'youtube_shorts' });
        expect(await view()).toMatchObject({ waiting: true });
        await app.data('cancel-stats-sign-in', { platform: 'tiktok' });
        expect(await view()).toMatchObject({ waiting: false, state: 'disconnected' });
    });

    it('succeeds with no video, and sends nothing once disconnected', async () => {
        fake.videos = [];
        await connect();
        expect(await view()).toMatchObject({ state: 'connected', reels: 0, error: null });
        await app.data('disconnect-stats', { platform: 'tiktok' });
        const sent = fake.received.length;
        await update();
        expect(fake.received).toHaveLength(sent);
        expect((await view())?.state).toBe('disconnected');
    });

    it('counts a video imported from a file once and keeps its match', async () => {
        const preview = await app.data('preview-stats-import', { paths: [samplePath(SAMPLE.tiktokContent)] });
        const [file] = preview.files;
        await app.data('import-stats', {
            files: [{ path: file?.path ?? '', entry: null, asOf: file?.asOf ?? '', period: null, songId: null }],
        });
        const row = (await app.data('show-stats', {})).unmatched.find((entry) => entry.label?.startsWith('Rouge Néon'));
        await app.data('match-stat-row', { rowId: row?.id ?? '', to: { type: 'ignore' } });
        fake.videos = [video('7500000000000000001')];
        await connect();
        const after = await app.data('show-stats', {});
        expect(after.ignoredCount).toBe(1);
        expect(after.unmatchedCount).toBe(0);
    });

    it('sets aside the content file once videos are fetched, not the overview file', async () => {
        await connect();
        const preview = await app.data('preview-stats-import', {
            paths: [samplePath(SAMPLE.tiktokContent), samplePath(SAMPLE.tiktokOverview)],
        });
        expect(preview.files.map((file) => file.setAside)).toEqual([true, false]);
    });
});
