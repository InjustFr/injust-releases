import type { Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { DEMO_NOW, openPage, seedDemo } from './support/demo';

const SIZES = [
    [720, 560],
    [1280, 820],
    [1920, 1080],
] as const;
const PAGES = [
    '#/next',
    '#/releases',
    '#/songs',
    '#/publishing',
    '#/publishing?tab=footage',
    '#/publishing?tab=stats',
    '#/library',
    '#/settings',
];

function findFaults(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const faults: string[] = [];
        const screen = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > screen + 1) {
            faults.push('the window scrolls sideways');
        }
        if (document.documentElement.scrollTop > 0) {
            faults.push('the window itself scrolls');
        }
        for (const element of document.querySelectorAll('button, a[href], input, select, textarea, h1, h2')) {
            const box = element.getBoundingClientRect();
            if (
                box.width < 2 ||
                box.height < 2 ||
                box.right < 0 ||
                !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
            ) {
                continue;
            }
            let right = screen;
            let scrolls = false;
            for (let parent = element.parentElement; parent !== null && parent !== document.body; parent = parent.parentElement) {
                const { overflowX } = getComputedStyle(parent);
                if (overflowX === 'visible') {
                    continue;
                }
                if (overflowX === 'auto' || overflowX === 'scroll') {
                    scrolls = parent.scrollWidth > parent.clientWidth + 1;
                }
                right = Math.min(right, parent.getBoundingClientRect().right);
            }
            if (!scrolls && box.right > right + 1) {
                faults.push(
                    `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute('aria-label')) ?? ''}" is cut off`,
                );
            }
        }
        return faults;
    });
}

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
                    await expect.poll(() => findFaults(page), { message: `${hash} at ${String(width)}x${String(height)}` }).toEqual([]);
                }
            }
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
