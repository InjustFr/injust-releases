import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, PROJECT_ROOT, test } from './support/app';
import { call } from './support/helpers';
import { DEMO_NOW, openPage, seedDemo } from './support/demo';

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

async function noHorizontalScroll(page: Page): Promise<void> {
    const overflow = await page.evaluate(() => {
        const main = document.getElementById('main');
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            main: main === null ? 0 : main.scrollWidth - main.clientWidth,
        };
    });
    expect(overflow.page).toBeLessThanOrEqual(0);
    expect(overflow.main).toBeLessThanOrEqual(0);
}

async function settle(page: Page): Promise<void> {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
}

test('screens of Publishing, What’s next, the post editor, the song and Settings in light and dark, wide and narrow', async () => {
    test.setTimeout(240_000);
    mkdirSync(OUT, { recursive: true });
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            const single = await call(page, 'show-release', { id: ids.single });
            const cover = single.plan.steps.find((step) => step.templateKey === 'cover_reveal');
            for (const appearance of APPEARANCES) {
                await call(page, 'choose-appearance', { appearance });
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    const shot = async (name: string): Promise<void> => {
                        await settle(page);
                        await noHorizontalScroll(page);
                        await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}-${appearance}.png`) });
                    };

                    await openPage(page, '#/publishing');
                    await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
                    await expect(page.locator('[data-post-row]').first()).toBeVisible();
                    for (const row of await page.locator('[data-post-row]').all()) {
                        expect((await row.getAttribute('aria-label')) ?? '').not.toBe('');
                    }
                    await shot('publishing');

                    await page.getByRole('button', { name: /^Show \d+ more/u }).click();
                    const view = await call(page, 'show-publishing', {});
                    await expect(page.locator('[data-release-day]')).toHaveCount(view.releaseDays.length);
                    await page.locator('[data-release-day]').first().scrollIntoViewIfNeeded();
                    await shot('publishing-release-week');

                    await page.locator('[data-post-row]').first().focus();
                    await page.keyboard.press('Enter');
                    await expect(page.getByRole('dialog', { name: 'Edit post' })).toBeVisible();
                    await shot('post-editor');
                    await page.keyboard.press('Escape');
                    await expect(page.getByRole('dialog', { name: 'Edit post' })).toBeHidden();

                    await openPage(page, '#/next');
                    await expect(page.getByRole('heading', { level: 2, name: 'Steps and videos' })).toBeVisible();
                    await shot('next-with-posts');

                    await openPage(page, `#/releases/${ids.single}?tab=plan#step-${cover?.id ?? ''}`);
                    await expect(page.getByText('It is in Publishing.').first()).toBeVisible();
                    await shot('plan-posting-step');

                    await openPage(page, `#/songs/${ids.songs.dm}`);
                    await expect(page.getByText(/In rotation since/u)).toBeVisible();
                    await shot('song-promotion');

                    await openPage(page, '#/settings#publishing');
                    await expect(page.getByRole('region', { name: 'Publishing' })).toBeVisible();
                    await page.getByRole('region', { name: 'Publishing' }).scrollIntoViewIfNeeded();
                    await shot('settings-publishing');
                }
            }
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});

test('an empty Publishing page offers to promote a song or open Releases', async ({ app, page }) => {
    mkdirSync(OUT, { recursive: true });
    await openPage(page, '#/publishing');
    await expect(page.getByText('Songs join on their release’s cover reveal.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Promote a song…' })).toBeVisible();
    for (const appearance of APPEARANCES) {
        await call(page, 'choose-appearance', { appearance });
        for (const [width, height] of SIZES) {
            await resize(app, width, height);
            await settle(page);
            await noHorizontalScroll(page);
            await page.screenshot({ path: join(OUT, `publishing-empty-${String(width)}x${String(height)}-${appearance}.png`) });
        }
    }
});
