import { join } from 'node:path';
import type { Locator } from '@playwright/test';
import { AudioFixtures } from '../support/AudioFixtures';
import { call } from './support/helpers';
import { expect, test } from './support/app';

const WINDOWS: readonly (readonly [number, number])[] = [
    [1728, 1117],
    [1440, 900],
    [1280, 820],
    [1100, 800],
    [720, 800],
];

const misalignment = (flat: Locator): Promise<number> =>
    flat.evaluate((figure) => {
        const box = (selector: string): DOMRect => {
            const element = figure.querySelector(selector);
            if (element === null) {
                throw new Error(`No ${selector}`);
            }
            return element.getBoundingClientRect();
        };
        const band = figure.getBoundingClientRect();
        const art = box('img');
        const back = box('.sleeve-back');
        const topRight = box('.crop-marks__corner--top-right');
        const bottomRight = box('.crop-marks__corner--bottom-right');
        const bottomLeft = box('.crop-marks__corner--bottom-left');
        const offsets = [
            band.right - art.right - parseFloat(getComputedStyle(figure).paddingRight),
            topRight.left - art.right,
            topRight.bottom - art.top,
            bottomRight.left - art.right,
            bottomRight.top - art.bottom,
            bottomLeft.right - back.left,
            bottomLeft.top - back.bottom,
        ];
        return Math.max(...offsets.map(Math.abs));
    });

test('the band wraps only the flat and the crop marks sit at the corners of the artwork and the back cover', async ({
    app,
    page,
    sandbox,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const release = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2026-12-18', tone: null });
    for (const title of ['Life’s So Fucked Up', 'She Needs Help', 'Never Good Enough', 'Song 4', 'Song 5']) {
        await call(page, 'add-new-song-to-release', { releaseId: release.id, title });
    }
    const cover = AudioFixtures.png(join(sandbox.root, 'library', 'Untitled EP', 'cover.png'), 64, 64, 40);
    const report = await call(page, 'link-files', { target: { type: 'release', id: release.id }, paths: [cover], kind: 'artwork' });
    await call(page, 'choose-cover', { releaseId: release.id, linkId: report.linked[0]?.id ?? '' });
    await page.evaluate((id) => {
        window.location.hash = `#/releases/${id}`;
    }, release.id);

    const flat = page.getByRole('figure', { name: 'Untitled EP, back cover and artwork' });
    await expect(flat.getByRole('img', { name: 'Untitled EP artwork' })).toBeVisible();

    for (const [width, height] of WINDOWS) {
        await app.evaluate(
            ({ BrowserWindow }, [w, h]) => {
                BrowserWindow.getAllWindows()[0]?.setContentSize(w, h);
            },
            [width, height] as const,
        );
        await page.waitForFunction((w) => window.innerWidth === w, width);
        await expect.poll(() => misalignment(flat), { message: `${String(width)} × ${String(height)}` }).toBeLessThan(1);
    }
});

test('the pressed flat of the release-day dialog keeps its crop marks on the artwork', async ({ app, page, sandbox }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const release = await call(page, 'create-release', { title: 'Out Today EP', type: 'ep', releaseOn: '2026-10-08', tone: null });
    for (const title of ['Break Me', 'She Needs Help', 'Never Good Enough']) {
        await call(page, 'add-new-song-to-release', { releaseId: release.id, title });
    }
    const cover = AudioFixtures.png(join(sandbox.root, 'library', 'Out Today EP', 'cover.png'), 64, 64, 40);
    const report = await call(page, 'link-files', { target: { type: 'release', id: release.id }, paths: [cover], kind: 'artwork' });
    await call(page, 'choose-cover', { releaseId: release.id, linkId: report.linked[0]?.id ?? '' });
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(1280, 820);
    });
    await page.waitForFunction(() => window.innerWidth === 1280);
    await page.reload();

    const dialog = page.getByRole('dialog', { name: 'Out Today EP is out.' });
    const flat = dialog.locator('[data-test="flat"]');
    await expect(flat.getByRole('img', { name: 'Out Today EP artwork' })).toBeVisible();
    await expect.poll(() => misalignment(flat)).toBeLessThan(1);
});
