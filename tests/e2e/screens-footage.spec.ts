import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, PROJECT_ROOT, test } from './support/app';
import { answerDialogs, call, windowRefocused } from './support/helpers';
import { openPage } from './support/demo';
import { FOOTAGE_NOW, seedFootage } from './support/footage';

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
        const probe = document.createElement('span');
        probe.style.color = 'var(--color-late)';
        document.body.append(probe);
        const late = getComputedStyle(probe).color;
        probe.remove();
        const red = [
            ...document.querySelectorAll('.footage-tab *, .clip-import *, .pick-clips *, [data-clip-line], [data-clip-line] *'),
        ].filter((element) => getComputedStyle(element).color === late).length;
        const unnamed = [
            ...document.querySelectorAll('[data-clip-row], .footage-tab button, .clip-import button, .pick-clips button'),
        ].filter((element) => (element.getAttribute('aria-label') ?? element.textContent).trim() === '').length;
        return {
            page: document.documentElement.scrollWidth - window.innerWidth,
            main: main === null ? 0 : main.scrollWidth - main.clientWidth,
            media: document.querySelectorAll('video').length,
            red,
            unnamed,
        };
    });
    expect(found.page).toBeLessThanOrEqual(0);
    expect(found.main).toBeLessThanOrEqual(0);
    expect(found.media).toBe(0);
    expect(found.unnamed).toBe(0);
}

test('screens of the footage library, the clip import, the pick dialog and the plan with clips, in light and dark, wide and narrow', async () => {
    test.setTimeout(300_000);
    mkdirSync(OUT, { recursive: true });
    const sandbox = createSandbox();
    try {
        const world = await seedFootage(sandbox);
        const app = await launch(sandbox, { now: FOOTAGE_NOW });
        try {
            const page = await mainWindow(app);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await answerDialogs(app, [world.folder]);
            const shot = async (name: string, width: number, height: number, appearance: string): Promise<void> => {
                await checks(page);
                await page.screenshot({ path: join(OUT, `${name}-${String(width)}x${String(height)}-${appearance}.png`) });
            };

            for (const appearance of APPEARANCES) {
                await call(page, 'choose-appearance', { appearance });
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    await openPage(page, '#/publishing?tab=footage');
                    await expect(page.getByText('No video linked yet.', { exact: false })).toBeVisible();
                    await shot('footage-empty', width, height, appearance);

                    await page
                        .locator('[data-shoot="video_shoot"]')
                        .filter({ hasText: 'Untitled EP' })
                        .getByRole('button', { name: 'Import clips…' })
                        .click();
                    const dialog = page.getByRole('dialog', { name: /^Import clips/u });
                    await expect(dialog.getByRole('button', { name: 'Import 5 clips' })).toBeVisible();
                    await shot('clip-import', width, height, appearance);
                    await page.keyboard.press('Escape');
                    await expect(dialog).toBeHidden();
                }
            }

            const preview = await call(page, 'preview-clip-import', { target: { type: 'step', id: world.shootId }, folder: world.folder });
            await call(page, 'import-clips', {
                target: { type: 'step', id: world.shootId },
                folder: world.folder,
                files: preview.rows.map((row) => ({ path: row.path, songId: row.guess.songId, kind: row.guess.kind })),
                linkFolder: true,
            });
            const footage = await call(page, 'show-footage', {});
            const byName = (name: string) => footage.clips.find((clip) => clip.link.name === name)?.link.id ?? '';
            const publishing = await call(page, 'show-publishing', {});
            const next = publishing.posts.find((post) => post.song?.title === 'She Needs Help' && post.origin === 'rhythm');
            const later = publishing.posts.find((post) => post.song?.title === 'She Needs Help' && post.kind === 'performance');
            await call(page, 'set-post-clips', { postKey: next?.key ?? '', linkIds: [byName('snh_gtr_take1.mov')] });
            await call(page, 'mark-clips-used', { clips: [{ linkId: byName('broll_rain.mov'), on: '2027-08-18' }] });
            rmSync(join(world.folder, 'snh_gtr_take2.mov'));
            await windowRefocused(app);
            await page.reload();

            for (const appearance of APPEARANCES) {
                await call(page, 'choose-appearance', { appearance });
                for (const [width, height] of SIZES) {
                    await resize(app, width, height);
                    await openPage(page, '#/publishing?tab=footage');
                    await expect(page.locator('[data-clip-row]').first()).toBeVisible();
                    await shot('footage', width, height, appearance);
                    await page.locator('[data-clip-row]').last().scrollIntoViewIfNeeded();
                    await shot('footage-clips', width, height, appearance);

                    await openPage(page, `#/publishing#post-${encodeURIComponent(later?.key ?? next?.key ?? '')}`);
                    await expect(page.locator('[data-clip-line]').first()).toBeVisible();
                    await shot('plan-with-clips', width, height, appearance);

                    const row = page.locator(`[data-post-key="${next?.key ?? ''}"]`).first();
                    await openPage(page, `#/publishing#post-${encodeURIComponent(next?.key ?? '')}`);
                    await row.getByRole('button', { name: 'More actions' }).click();
                    await page.getByRole('menuitem', { name: 'Pick clips…' }).click();
                    const picker = page.getByRole('dialog', { name: /^Pick clips/u });
                    await expect(picker.getByRole('checkbox', { name: 'snh_gtr_take1.mov' })).toBeVisible();
                    await picker.getByRole('button', { name: 'Show' }).first().click();
                    await shot('pick-clip', width, height, appearance);
                    await page.keyboard.press('Escape');
                    await expect(picker).toBeHidden();

                    await openPage(page, `#/songs/${world.ids.songs.snh}`);
                    await page.locator('.song-footage').scrollIntoViewIfNeeded();
                    await expect(page.locator('.song-footage')).toContainText('clips');
                    await shot('song-footage', width, height, appearance);
                }
            }
            await openPage(page, `#/releases/${world.ids.ep}?tab=plan#step-${world.shootId}`);
            await expect(page.locator(`#step-${world.shootId}`)).toContainText('5 clips, 2 ready.');
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
