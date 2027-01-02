import type { Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { DEMO_NOW, openPage, seedDemo } from './support/demo';
import { measureLayout } from './support/measure';

const SIZES = [
    [720, 560],
    [1280, 820],
    [1920, 1080],
] as const;
const PAGES = [
    '#/next',
    '#/releases',
    '#/songs',
    '#/songs/review',
    '#/publishing',
    '#/publishing?tab=footage',
    '#/publishing?tab=stats',
    '#/library',
    '#/settings',
];

const windowScrolls = (page: Page): Promise<{ sideways: boolean; down: boolean }> =>
    page.evaluate(() => ({
        sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        down: document.documentElement.scrollTop > 0,
    }));

test('nothing is cut off and the window itself never scrolls, from the smallest window to a big one', async () => {
    test.setTimeout(120_000);
    const sandbox = createSandbox();
    try {
        await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            for (const hash of PAGES) {
                await openPage(page, hash);
                await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
                for (const [width, height] of SIZES) {
                    await app.evaluate(
                        ({ BrowserWindow }, [w, h]) => {
                            BrowserWindow.getAllWindows()[0]?.setContentSize(w, h);
                        },
                        [width, height] as const,
                    );
                    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(width);
                    await page.mouse.move(width / 2, height / 2);
                    await page.mouse.wheel(0, 2000);
                    const message = `${hash} at ${String(width)}x${String(height)}`;
                    await expect.poll(() => windowScrolls(page), { message }).toEqual({ sideways: false, down: false });
                    await expect.poll(() => page.evaluate(measureLayout), { message }).toEqual([]);
                }
            }
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
