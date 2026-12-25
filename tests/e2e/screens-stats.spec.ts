import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { createSandbox, expect, PROJECT_ROOT, test } from './support/app';
import { answerDialogs, call, chooseAppearance } from './support/helpers';
import { openPage, seedDemo } from './support/demo';
import { openStatsApp, plannedVideos, statsPaths, tickPostedBut, writeStatsFiles } from './support/stats';

const OUT = join(PROJECT_ROOT, 'test-results', 'screens');
const SIZES = [
    [1440, 900],
    [720, 800],
] as const;
const APPEARANCES = ['light', 'dark'] as const;

async function resize(app: ElectronApplication, width: number, height: number): Promise<void> {
    await app.evaluate(
        ({ BrowserWindow }, [w, h]) => {
            BrowserWindow.getAllWindows()[0]?.setContentSize(w, h);
        },
        [width, height] as const,
    );
}

async function settle(page: Page): Promise<void> {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
    await page.evaluate(() =>
        Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))).then(() => undefined),
    );
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
}

async function checks(page: Page, scope: string): Promise<void> {
    const found = await page.evaluate((selector) => {
        const main = document.getElementById('main');
        const probe = document.createElement('span');
        probe.style.color = 'var(--color-late)';
        document.body.append(probe);
        const late = getComputedStyle(probe).color;
        probe.remove();
        const red = [...document.querySelectorAll<HTMLElement>(`${selector}, ${selector} *`)].filter(
            (element) => getComputedStyle(element).color === late || getComputedStyle(element).backgroundColor === late,
        ).length;
        const running = document.getAnimations().filter((animation) => {
            const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
            return animation.playState === 'running' && target instanceof Element && target.closest(selector) !== null;
        }).length;
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            main: main === null ? 0 : main.scrollWidth - main.clientWidth,
            red,
            media: document.querySelectorAll('video, audio').length,
            running,
            unnamed: [...document.querySelectorAll(`${selector} button, ${selector} [data-stat-row]`)].filter(
                (element) => (element.getAttribute('aria-label') ?? element.textContent).trim() === '',
            ).length,
        };
    }, scope);
    expect(found.page).toBeLessThanOrEqual(0);
    expect(found.main).toBeLessThanOrEqual(0);
    expect(found.red, `${scope} uses the late colour`).toBe(0);
    expect(found.media).toBe(0);
    expect(found.running).toBe(0);
    expect(found.unnamed, `${scope} has a control with no name`).toBe(0);
}

test('screens of Stats, its import, the results and the promotion review in light and dark, wide and narrow', async () => {
    test.setTimeout(300_000);
    mkdirSync(OUT, { recursive: true });
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const files = writeStatsFiles(sandbox, await plannedVideos(sandbox));
        const { app, page } = await openStatsApp(sandbox);
        try {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await answerDialogs(app, statsPaths(files));
            const shoot = async (name: string, scope: string): Promise<void> => {
                for (const appearance of APPEARANCES) {
                    await chooseAppearance(page, appearance);
                    for (const [width, height] of SIZES) {
                        await resize(app, width, height);
                        await settle(page);
                        await checks(page, scope);
                        await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}-${appearance}.png`) });
                    }
                }
            };

            await openPage(page, '#/publishing?tab=stats');
            await expect(page.getByText('No stats imported yet.', { exact: false })).toBeVisible();
            await shoot('stats-empty', '.stats');

            await page.getByRole('button', { name: 'Import stats files…' }).first().click();
            await expect(page.getByRole('dialog', { name: 'Import stats files' }).getByText('Instagram posts')).toBeVisible();
            await shoot('stats-import', '[role="dialog"]');
            await page.getByRole('dialog', { name: 'Import stats files' }).getByRole('button', { name: 'Import 4 files' }).click();
            await expect(page.getByRole('dialog', { name: 'Import stats files' })).toBeHidden();
            await tickPostedBut(page, 2);
            await page.reload();
            await page.emulateMedia({ reducedMotion: 'reduce' });

            await openPage(page, '#/publishing?tab=stats&view=files');
            await expect(page.locator('[data-stat-row]').first()).toBeVisible();
            await page.evaluate(() => {
                document.getElementById('main')?.scrollTo({ top: 0 });
            });
            await shoot('stats', '.stats');
            const view = (name: string) =>
                page.getByRole('tablist', { name: 'Stats views' }).getByRole('tab', { name: new RegExp(`^${name}`, 'u') });
            for (const [tab, headings] of [
                ['All platforms', ['Last 28 days', 'By month posted']],
                ['By platform', ['Overview', 'Progression']],
                ['Videos', ['By series', 'By song', 'Videos']],
                ['Spotify', ['Progression', 'Spotify, songs']],
            ] as const) {
                await view(tab).click();
                for (const heading of headings) {
                    await page.getByRole('heading', { name: heading, exact: true }).evaluate((element) => {
                        element.scrollIntoView({ block: 'start' });
                    });
                    await shoot(`stats-${tab}-${heading}`.toLowerCase().replaceAll(/[ ,]+/gu, '-'), '.stats');
                }
            }
            await view('Files').click();

            await page.locator('[data-stat-row]').first().getByRole('button', { name: 'Post…' }).click();
            await expect(page.getByRole('dialog', { name: 'Match to a post' })).toBeVisible();
            await shoot('stats-match-post', '[role="dialog"]');
            await page.keyboard.press('Escape');

            await openPage(page, `#/releases/${ids.single}`);
            const results = page.getByRole('heading', { name: 'Results', exact: true });
            await expect(results).toBeVisible();
            await results.scrollIntoViewIfNeeded();
            await shoot('release-results', '.release-results');

            await openPage(page, `#/songs/${ids.songs.lsfu}`);
            await page.getByRole('heading', { name: 'Results', exact: true }).scrollIntoViewIfNeeded();
            await shoot('song-results', '.song-results');

            const single = await call(page, 'show-release', { id: ids.single });
            const step = single.plan.steps.find((candidate) => candidate.review);
            await openPage(page, `#/releases/${ids.single}?tab=plan#step-${step?.id ?? ''}`);
            await page.getByRole('button', { name: 'Review the songs…' }).scrollIntoViewIfNeeded();
            await shoot('plan-review-note', `#step-${step?.id ?? ''}`);
            await page.getByRole('button', { name: 'Review the songs…' }).click();
            await expect(page.getByRole('dialog', { name: /^Promotion review/u }).getByText('Stays in rotation.')).toBeVisible();
            await shoot('promotion-review', '[role="dialog"]');
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
