import type { Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { call, toast } from './support/helpers';
import { DEMO_NOW, openPage, seedDemo } from './support/demo';

const PERFORMANCE = '01KBY0PERF0RMANCE000000000';
const NAME = '1 Hour / 1 Inspiration';

const posts = async (page: Page) => {
    const view = await call(page, 'show-publishing', {});
    return [...view.missed, ...view.posts];
};

const keys = async (page: Page): Promise<string[]> => (await posts(page)).map((entry) => entry.key);

const rhythmPosts = async (page: Page): Promise<{ key: string; day: string }[]> =>
    (await posts(page)).filter((entry) => entry.origin === 'rhythm').map((entry) => ({ key: entry.key, day: entry.day }));

const episodeKey = async (page: Page): Promise<string | undefined> =>
    (await keys(page)).find((key) => key.startsWith('e:') && !key.includes(PERFORMANCE));

test('Louis starts a pilot that takes a rhythm slot, tags a post with a series, pauses and changes the rhythm series, each with Undo (Y1–Y11)', async () => {
    test.setTimeout(180_000);
    const sandbox = createSandbox();
    try {
        await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            const rhythmBefore = await rhythmPosts(page);

            await openPage(page, '#/publishing?tab=series');
            await expect(page.getByRole('tab', { name: 'Series' })).toHaveAttribute('data-state', 'active');
            await expect(page.locator(`#series-${PERFORMANCE}`)).toContainText('Fed by your rhythm.');

            await page.getByRole('button', { name: 'New series…' }).click();
            const dialog = page.getByRole('dialog', { name: 'New series' });
            await dialog.getByLabel('Name').fill(NAME);
            await dialog.getByRole('button', { name: 'Create series' }).click();
            await expect(toast(page, `${NAME} created.`)).toBeVisible();

            const list = await call(page, 'show-series', {});
            const series = list.series.find((entry) => entry.name === NAME);
            expect(series).toMatchObject({ state: 'pilot', everyDays: 7, feedsRhythm: false });
            const key = await episodeKey(page);
            expect(key).toBe(`e:${series?.id ?? ''}:2027-07-02`);
            const after = await keys(page);
            const rhythmAfter = await rhythmPosts(page);
            const episodeDays = after.filter((entry) => entry.startsWith(`e:${series?.id ?? ''}:`)).map((entry) => entry.slice(-10));
            expect(episodeDays.length).toBeGreaterThan(0);
            expect(rhythmAfter.filter((entry) => episodeDays.includes(entry.day))).toEqual([]);
            expect(
                rhythmBefore.filter((entry) => !episodeDays.includes(entry.day) && !rhythmAfter.some((kept) => kept.key === entry.key)),
            ).toEqual([]);

            await openPage(page, '#/publishing?tab=plan');
            await expect(
                page
                    .locator(`[data-post-key="${key ?? ''}"]`)
                    .first()
                    .locator('[data-series-tag]'),
            ).toHaveText(`${NAME} · #1`);

            const first = rhythmAfter.find((entry) => entry.day > '2027-07-02')?.key ?? '';
            const seriesOf = async (): Promise<string | null | undefined> => {
                const post = (await posts(page)).find((entry) => entry.key === first);
                expect(post).toBeDefined();
                return post?.series?.name ?? null;
            };
            const tag = page.locator(`[data-post-key="${first}"]`).first().locator('[data-series-tag]');
            expect(await seriesOf()).toBe('Performance');
            await page.locator(`[data-post-key="${first}"]`).first().locator('[data-post-row]').focus();
            await page.keyboard.press('Enter');
            const editor = page.getByRole('dialog', { name: 'Edit post' });
            await editor.getByRole('combobox', { name: 'Series' }).click();
            await page.getByRole('option', { name: NAME }).click();
            await editor.getByRole('button', { name: 'Save' }).click();
            await expect(toast(page, 'Saved.')).toBeVisible();
            await expect.poll(seriesOf).toBe(NAME);
            await expect(tag).toContainText(NAME);
            await toast(page, 'Saved.').getByRole('button', { name: 'Undo' }).click();
            await expect.poll(seriesOf).toBe('Performance');
            await expect(tag).toContainText('Performance');

            await page.locator(`[data-post-key="${first}"]`).first().locator('[data-post-row]').focus();
            await page.keyboard.press('Enter');
            await editor.getByRole('combobox', { name: 'Series' }).click();
            await page.getByRole('option', { name: 'No series' }).click();
            await editor.getByRole('button', { name: 'Save' }).click();
            await expect.poll(seriesOf).toBeNull();
            await expect(tag).toHaveCount(0);

            await openPage(page, '#/publishing?tab=series');
            const row = page.locator(`#series-${series?.id ?? ''}`);
            await row.getByRole('button', { name: /actions/iu }).click();
            await page.getByRole('menuitem', { name: 'Pause' }).click();
            await expect(toast(page, `${NAME} paused.`)).toBeVisible();
            await expect.poll(() => episodeKey(page)).toBeUndefined();
            await toast(page, `${NAME} paused.`).getByRole('button', { name: 'Undo' }).click();
            await expect.poll(() => episodeKey(page)).toBe(key);

            await openPage(page, '#/publishing?tab=plan');
            const performance = rhythmAfter.find((entry) => entry.day > '2027-07-02' && entry.key !== first)?.key ?? '';
            await page
                .locator(`[data-post-key="${performance}"]`)
                .first()
                .getByRole('button', { name: /actions/iu })
                .click();
            await page.getByRole('menuitem', { name: 'Replace with another series…' }).click();
            const firstOpen = page.getByRole('dialog', { name: /^Replace /u });
            await expect(firstOpen.getByRole('combobox', { name: 'Series' })).toContainText(NAME);
            await expect(firstOpen.getByRole('combobox', { name: 'Song' })).toHaveValue('No song');
            await firstOpen.getByRole('button', { name: 'Cancel' }).click();
            await expect(firstOpen).toHaveCount(0);

            const episode = async () => (await posts(page)).find((entry) => entry.key === key);
            const planned = await episode();
            await page
                .locator(`[data-post-key="${key ?? ''}"]`)
                .first()
                .getByRole('button', { name: /actions/iu })
                .click();
            await page.getByRole('menuitem', { name: 'Replace with another series…' }).click();
            const replacing = page.getByRole('dialog', { name: /^Replace /u });
            await expect(replacing.getByRole('combobox', { name: 'Series' })).toContainText('Performance');
            await replacing.getByRole('button', { name: 'Replace video' }).click();
            await expect(toast(page, 'is now Performance, ')).toBeVisible();
            await expect.poll(async () => (await episode())?.series?.name).toBe('Performance');
            expect(await episode()).toMatchObject({ day: planned?.day, kind: 'performance' });
            expect((await posts(page)).filter((entry) => entry.day === planned?.day && entry.origin === 'rhythm')).toEqual([]);
            await toast(page, 'is now Performance, ').getByRole('button', { name: 'Undo' }).click();
            await expect.poll(async () => (await episode())?.series?.name).toBe(NAME);
            expect(await episode()).toMatchObject({ day: planned?.day, kind: planned?.kind, song: null });

            await call(page, 'choose-rhythm-series', { seriesId: series?.id ?? null });
            expect((await call(page, 'show-series', {})).rhythmSeries?.name).toBe(NAME);
            await call(page, 'choose-rhythm-series', { seriesId: PERFORMANCE });
            expect((await call(page, 'show-series', {})).rhythmSeries?.id).toBe(PERFORMANCE);
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});

test('Louis plans two videos a week under one number, changes the day of one and undoes it (Y1, Y4, Y6)', async () => {
    const sandbox = createSandbox();
    try {
        await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            const page = await mainWindow(app);
            await openPage(page, '#/publishing?tab=series');
            await page.getByRole('button', { name: 'New series…' }).click();
            const dialog = page.getByRole('dialog', { name: 'New series' });
            await dialog.getByLabel('Name').fill(NAME);
            await dialog.getByRole('combobox', { name: 'Kind of video 1' }).click();
            await page.getByRole('option', { name: 'Performance', exact: true }).click();
            await dialog.getByRole('button', { name: 'Add a video' }).click();
            await expect(dialog.getByRole('combobox', { name: 'Day of video 2' })).toBeFocused();
            await page.keyboard.press('Enter');
            await page.getByRole('option', { name: 'Tuesday' }).click();
            const second = dialog.getByRole('combobox', { name: 'Day of video 2' });
            await dialog.getByLabel('Every').fill('10');
            await page.keyboard.press('Tab');
            await expect(second).toHaveText('day 5 of 10');
            await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            await dialog.getByLabel('Every').fill('7');
            await page.keyboard.press('Tab');
            await expect(second).toHaveText('Tuesday');
            await dialog.getByRole('button', { name: 'Create series' }).click();
            await expect(toast(page, `${NAME} created.`)).toBeVisible();

            const find = async () => (await call(page, 'show-series', {})).series.find((entry) => entry.name === NAME);
            const id = (await find())?.id ?? '';
            const row = page.locator(`#series-${id}`);
            await expect(row).toContainText('Every Friday (Performance) and Tuesday.');
            const episodes = async () =>
                (await posts(page))
                    .filter((entry) => entry.series?.id === id)
                    .map((entry) => `${entry.day} ${String(entry.series?.number)}`)
                    .slice(0, 4);
            const planned = ['2027-07-02 1', '2027-07-06 1', '2027-07-09 2', '2027-07-13 2'];
            expect(await episodes()).toEqual(planned);

            await row.getByRole('button', { name: /actions/iu }).click();
            await page.getByRole('menuitem', { name: 'Edit…' }).click();
            const editor = page.getByRole('dialog', { name: `Edit ${NAME}` });
            await editor.getByRole('combobox', { name: 'Day of video 2' }).click();
            await page.getByRole('option', { name: 'Wednesday' }).click();
            await editor.getByRole('button', { name: 'Save' }).click();
            await expect.poll(episodes).toEqual(['2027-07-02 1', '2027-07-07 1', '2027-07-09 2', '2027-07-14 2']);
            await toast(page, 'Saved.').getByRole('button', { name: 'Undo' }).click();
            await expect.poll(episodes).toEqual(planned);
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
