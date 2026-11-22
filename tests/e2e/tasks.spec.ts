import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import type { TaskFeed } from '../../src/contract/taskFeed';
import { expect, PROJECT_ROOT, test, type Sandbox } from './support/app';
import { call, windowRefocused } from './support/helpers';

const ARCHIVE = join(PROJECT_ROOT, 'out', 'sp-plugin', 'injust-releases-sp.zip');
const LIMITS: Readonly<Record<string, number>> = {
    'manifest.json': 100 * 1024,
    'plugin.js': 5 * 1024 * 1024,
    'index.html': 100 * 1024,
    'icon.svg': 100 * 1024,
};

function zipEntries(path: string): { name: string; size: number }[] {
    const zip = readFileSync(path);
    const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    const count = zip.readUInt16LE(end + 10);
    let offset = zip.readUInt32LE(end + 16);
    const entries: { name: string; size: number }[] = [];
    for (let index = 0; index < count; index += 1) {
        const nameLength = zip.readUInt16LE(offset + 28);
        const extra = zip.readUInt16LE(offset + 30);
        const comment = zip.readUInt16LE(offset + 32);
        entries.push({ name: zip.toString('utf8', offset + 46, offset + 46 + nameLength), size: zip.readUInt32LE(offset + 24) });
        offset += 46 + nameLength + extra + comment;
    }
    return entries;
}

const feedPath = (sandbox: Sandbox): string => join(sandbox.userData, 'super-productivity', 'tasks.json');
const readFeed = (sandbox: Sandbox): TaskFeed => JSON.parse(readFileSync(feedPath(sandbox), 'utf8')) as TaskFeed;

async function screens(app: ElectronApplication, page: Page, name: string): Promise<void> {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, height] of [
        [1440, 900],
        [720, 800],
    ] as const) {
        await app.evaluate(
            ({ BrowserWindow }, size) => {
                BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height);
            },
            { width, height },
        );
        for (const appearance of ['light', 'dark'] as const) {
            await call(page, 'choose-appearance', { appearance });
            await page.waitForTimeout(150);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
            await page.screenshot({
                path: join(PROJECT_ROOT, 'test-results', 'screens', `${name}-${String(width)}x${String(height)}-${appearance}.png`),
            });
        }
    }
    await call(page, 'choose-appearance', { appearance: 'system' });
}

test('ships the plugin zip with manifest.json and plugin.js at its root, within Super Productivity’s limits', () => {
    const entries = zipEntries(ARCHIVE);
    expect(entries.map((entry) => entry.name)).toEqual(['manifest.json', 'plugin.js', 'index.html', 'icon.svg']);
    for (const entry of entries) {
        expect(entry.size, entry.name).toBeLessThanOrEqual(LIMITS[entry.name] ?? 0);
    }
    const manifest = JSON.parse(readFileSync(join(PROJECT_ROOT, 'integrations', 'super-productivity', 'manifest.json'), 'utf8')) as {
        id: string;
        permissions: string[];
    };
    expect(manifest).toMatchObject({ id: 'injust-releases', permissions: ['nodeExecution'] });
});

test('shares tasks with Super Productivity through the two files (§10.9)', async ({ app, page, sandbox }) => {
    const song = await call(page, 'create-song', { title: 'Darkest Memories' });
    const single = await call(page, 'create-release', { title: 'Burn the Map', type: 'single', releaseOn: '2026-11-06', tone: null });
    await call(page, 'add-track', { releaseId: single.id, songId: song.id });
    await call(page, 'start-promotion', { songId: song.id, on: '2026-10-08' });

    await page.evaluate(() => {
        window.location.hash = '#/settings';
    });
    const section = page.getByTestId('settings-task-sharing');
    await expect(section.getByText('Share tasks with Super Productivity')).toBeVisible();
    await expect(section.getByRole('button', { name: 'Save the plugin…' })).toBeEnabled();
    await screens(app, page, 'settings-tasks-off');
    await section.getByRole('switch').click();
    await expect.poll(() => existsSync(feedPath(sandbox))).toBe(true);
    await expect(section.getByText('Super Productivity hasn’t read the tasks yet.')).toBeVisible();

    const feed = readFeed(sandbox);
    expect(feed).toMatchObject({ format: 'injust-releases/task-feed', state: 'on', language: 'en' });
    const coverStep = (await call(page, 'show-release', { id: single.id })).plan.steps.find(
        (candidate) => candidate.templateKey === 'cover_reveal',
    );
    const step = feed.open.find((item) => item.id === `step:${coverStep?.id ?? ''}`);
    expect(step?.title).toMatch(/^Cover reveal: /u);
    const post = feed.open.filter((item) => item.kind === 'post').at(-1);
    expect(step).toBeDefined();
    expect(post).toBeDefined();
    const lyrics = (await call(page, 'show-song', { id: song.id })).stages.find((stage) => stage.key === 'lyrics');

    mkdirSync(join(sandbox.root, 'sp-bridge'), { recursive: true });
    const event = (seq: number, item: string, type: 'done' | 'skipped') => ({
        seq,
        instance: feed.instance,
        item,
        type,
        at: '2026-10-08T06:30:00.000Z',
    });
    writeFileSync(
        join(sandbox.root, 'sp-bridge', 'journal.json'),
        JSON.stringify({
            format: 'injust-releases/sp-journal',
            version: 1,
            epoch: 'e2eEpoch',
            plugin: '1.0.0',
            sp: '17.1.7',
            writtenAt: '2026-10-08T06:31:00.000Z',
            feedSeen: { instance: feed.instance, seq: feed.seq, at: '2026-10-08T06:31:00.000Z' },
            events: [event(1, step?.id ?? '', 'done'), event(2, post?.id ?? '', 'done'), event(3, `stage:${lyrics?.id ?? ''}`, 'done')],
        }),
    );
    await windowRefocused(app);

    await expect(section.getByText(/^2 changes from Super Productivity applied today at/u)).toBeVisible();
    await expect(section.getByText('Not applied: “Lyrics: Darkest Memories”. Start the vocal melody before the lyrics.')).toBeVisible();
    await expect(section.getByText(/^Super Productivity read the tasks today at/u)).toBeVisible();
    const cover = (await call(page, 'show-release', { id: single.id })).plan.steps.find(
        (candidate) => candidate.templateKey === 'cover_reveal',
    );
    expect(cover?.status).toBe('done');
    const publishing = await call(page, 'show-publishing', {});
    expect([...publishing.missed, ...publishing.posts].find((candidate) => `post:${candidate.key}` === post?.id)?.status).toBe('done');
    const next = await call(page, 'show-next', {});
    const listed = [...next.overdue, ...next.thisWeek, ...next.nextWeek, ...next.later];
    expect(listed.some((item) => item.kind === 'step' && item.id === cover?.id)).toBe(false);
    await expect.poll(() => readFeed(sandbox).journal.appliedThrough, { timeout: 10_000 }).toBe(3);
    await screens(app, page, 'settings-tasks');

    await section.getByRole('switch').click();
    await expect.poll(() => readFeed(sandbox).state).toBe('paused');
});
