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

async function checks(page: Page): Promise<void> {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
    const found = await page.evaluate(() => {
        const main = document.getElementById('main');
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            main: main === null ? 0 : main.scrollWidth - main.clientWidth,
            unnamed: [...document.querySelectorAll('.series-row button, [data-series-tag]')].filter(
                (element) => (element.getAttribute('aria-label') ?? element.textContent).trim() === '',
            ).length,
        };
    });
    expect(found.page).toBeLessThanOrEqual(0);
    expect(found.main).toBeLessThanOrEqual(0);
    expect(found.unnamed).toBe(0);
}

test('screens of the Series tab, its dialog and a post with its series tag, in light and dark, wide and narrow', async () => {
    test.setTimeout(240_000);
    mkdirSync(OUT, { recursive: true });
    const sandbox = createSandbox();
    try {
        await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await call(page, 'create-series', {
                name: '1 Hour / 1 Inspiration',
                premise: 'One hour to write, one take to film.',
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 1,
                everyDays: 7,
                firstOn: '2027-07-02',
                state: 'pilot',
            });
            await page.reload();
            const shot = async (name: string, width: number, height: number, appearance: string): Promise<void> => {
                await checks(page);
                await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}-${appearance}.png`) });
            };
            for (const appearance of APPEARANCES) {
                await call(page, 'choose-appearance', { appearance });
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    await openPage(page, '#/publishing?tab=series');
                    await expect(page.locator('[data-series-row]').first()).toBeVisible();
                    await shot('series', width, height, appearance);

                    await page.getByRole('button', { name: 'New series…' }).click();
                    const dialog = page.getByRole('dialog', { name: 'New series' });
                    await expect(dialog).toBeVisible();
                    await shot('series-dialog', width, height, appearance);
                    await page.keyboard.press('Escape');
                    await expect(dialog).toBeHidden();

                    await openPage(page, '#/publishing?tab=plan');
                    await expect(page.locator('[data-series-tag]').first()).toBeVisible();
                    await shot('plan-with-series', width, height, appearance);
                }
            }
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
