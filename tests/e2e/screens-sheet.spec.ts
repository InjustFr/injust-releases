import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, PROJECT_ROOT, test } from './support/app';
import { chooseAppearance } from './support/helpers';
import { DEMO_NOW, openPage, seedDemo } from './support/demo';
import { completeSingle, seedSheet } from './support/sheet';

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

async function checkScreen(page: Page): Promise<void> {
    const report = await page.evaluate(() => {
        const main = document.getElementById('main');
        const probe = document.createElement('span');
        probe.style.color = 'var(--color-late)';
        document.body.append(probe);
        const late = getComputedStyle(probe).color;
        probe.remove();
        const scope = document.querySelectorAll('.release-sheet *, .song-release-info *, .song-lyrics *, .settings-artist *');
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            main: main === null ? 0 : main.scrollWidth - main.clientWidth,
            late: [...scope].filter((element) => getComputedStyle(element).color === late).length,
            unnamed: [...document.querySelectorAll('[data-sheet-field], [data-copy]')].filter(
                (element) => (element.getAttribute('aria-label') ?? '').trim() === '',
            ).length,
            media: document.querySelectorAll('main video, main audio').length,
            running: document.getAnimations().filter((animation) => animation.playState === 'running').length,
        };
    });
    expect(report.page).toBeLessThanOrEqual(0);
    expect(report.main).toBeLessThanOrEqual(0);
    expect(report.late).toBe(0);
    expect(report.unnamed).toBe(0);
    expect(report.media).toBe(0);
    expect(report.running).toBe(0);
}

async function settle(page: Page): Promise<void> {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
    await page.evaluate(() =>
        Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))).then(() => undefined),
    );
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
}

test('screens of the release sheet, release info, credits and Settings › Artist in light and dark, wide and narrow', async () => {
    test.setTimeout(300_000);
    mkdirSync(OUT, { recursive: true });
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await seedSheet(page, sandbox.root, ids);
            for (const appearance of APPEARANCES) {
                await chooseAppearance(page, appearance);
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    const shot = async (name: string): Promise<void> => {
                        await settle(page);
                        await checkScreen(page);
                        await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}-${appearance}.png`) });
                    };

                    await openPage(page, `#/releases/${ids.ep}?tab=sheet`);
                    await expect(page.getByRole('heading', { level: 2, name: 'DistroKid' })).toBeVisible();
                    await shot('sheet');
                    await page.getByRole('heading', { level: 2, name: 'SACEM' }).scrollIntoViewIfNeeded();
                    await shot('sheet-sacem');

                    await openPage(page, `#/songs/${ids.songs.lsfu}`);
                    await expect(page.getByText('Release info', { exact: true })).toBeVisible();
                    await shot('song-release-info');

                    await page.getByRole('button', { name: 'Edit credits…' }).click();
                    await expect(page.getByRole('dialog', { name: /^Credits: / })).toBeVisible();
                    await shot('credits-dialog');
                    await page.keyboard.press('Escape');
                    await expect(page.getByRole('dialog')).toBeHidden();

                    await page.getByRole('button', { name: 'Edit release info…' }).click();
                    await expect(page.getByRole('dialog', { name: /^Release info: / })).toBeVisible();
                    await shot('release-info-dialog');
                    await page.keyboard.press('Escape');
                    await expect(page.getByRole('dialog')).toBeHidden();

                    await openPage(page, '#/settings#artist');
                    await expect(page.getByRole('region', { name: 'Artist' })).toBeVisible();
                    await page.getByRole('region', { name: 'Artist' }).scrollIntoViewIfNeeded();
                    await shot('settings-artist');
                }
            }
            await completeSingle(page, sandbox.root, ids);
            for (const appearance of APPEARANCES) {
                await chooseAppearance(page, appearance);
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    await openPage(page, `#/releases/${ids.single}?tab=sheet`);
                    await expect(page.getByRole('heading', { level: 2, name: 'DistroKid' })).toBeVisible();
                    await settle(page);
                    await checkScreen(page);
                    await page.screenshot({ path: join(OUT, `sheet-complete-${String(width)}x${String(height)}-${appearance}.png`) });
                }
            }
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
