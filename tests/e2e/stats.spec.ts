import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { createSandbox, expect, test, type Sandbox } from './support/app';
import { answerDialogs, call, toast } from './support/helpers';
import { openPage, seedDemo, type DemoIds } from './support/demo';
import { clickMenuLabel, fingerprint, openStatsApp, plannedVideos, statsPaths, writeStatsFiles, type StatsFiles } from './support/stats';

interface StatsWorld {
    sandbox: Sandbox;
    ids: DemoIds;
    files: StatsFiles;
    app: ElectronApplication;
    page: Page;
}

async function world(): Promise<StatsWorld> {
    const sandbox = createSandbox();
    const ids = await seedDemo(sandbox);
    const files = writeStatsFiles(sandbox, await plannedVideos(sandbox));
    const { app, page } = await openStatsApp(sandbox);
    return { sandbox, ids, files, app, page };
}

const statsTab = (page: Page, name: string) =>
    page.getByRole('tablist', { name: 'Stats views' }).getByRole('tab', { name: new RegExp(`^${name}`, 'u') });

async function close(current: StatsWorld): Promise<void> {
    await current.app.close();
    current.sandbox.dispose();
}

test('Louis imports his stats files, matches what is left once, and reads the results per release, song and kind', async () => {
    test.setTimeout(180_000);
    const current = await world();
    const { app, page, files, ids } = current;
    try {
        const before = fingerprint(statsPaths(files));
        await openPage(page, '#/publishing?tab=stats');
        await expect(page.getByRole('tab', { name: 'Stats' })).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByText('No stats imported yet.', { exact: false })).toBeVisible();
        await expect(page.getByText('Meta Business Suite, on the web', { exact: false })).toBeVisible();

        await answerDialogs(app, statsPaths(files));
        await page.getByRole('button', { name: 'Import stats files…' }).first().click();
        const dialog = page.getByRole('dialog', { name: 'Import stats files' });
        await expect(dialog.getByText('5 files. Nothing in them is changed.')).toBeVisible();
        await expect(dialog.getByText('Instagram posts')).toBeVisible();
        await expect(dialog.getByText('Choose CSV when you download from TikTok.')).toBeVisible();
        await expect(dialog.getByText('43 rows: 43 new, 2 to match, 1 photo or carousel.')).toBeVisible();
        await dialog.getByRole('button', { name: 'Import 4 files' }).click();
        await expect(toast(page, 'Imported 4 files: 197 rows, 3 to match.')).toBeVisible();
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('heading', { name: 'To match' })).toBeFocused();
        await expect(statsTab(page, 'Files')).toHaveAttribute('aria-selected', 'true');
        await expect(statsTab(page, 'Files')).toHaveText(/Files\s*3 to match/u);
        await expect(page).toHaveURL(/view=files/u);

        await expect(page.getByRole('tab', { name: /Stats\s*3 to match/u })).toBeVisible();
        await expect(page.getByText('3 rows not matched yet.', { exact: false })).toBeVisible();
        const rows = page.locator('[data-stat-row]');
        await expect(rows).toHaveCount(3);
        for (const row of await rows.all()) {
            expect((await row.getAttribute('aria-label')) ?? '').not.toBe('');
        }

        const late = rows.filter({ hasText: 'Late night in the studio' });
        await late.focus();
        await page.keyboard.press('o');
        const postDialog = page.getByRole('dialog', { name: 'Match to a post' });
        await expect(postDialog).toBeVisible();
        await postDialog.getByRole('checkbox').first().click();
        await postDialog.getByRole('button', { name: 'Match', exact: true }).click();
        await expect(toast(page, 'Matched to').first()).toBeVisible();
        await expect(late).toHaveCount(0);
        await expect(rows.and(page.locator(':focus'))).toHaveCount(1);

        const listed = await rows.count();
        await rows.last().focus();
        await page.keyboard.press('i');
        await expect(rows).toHaveCount(listed - 1);
        await expect(rows.last()).toBeFocused();
        await expect(rows.last()).toHaveAttribute('tabindex', '0');
        await toast(page, 'Ignored.').getByRole('button', { name: 'Undo' }).click();
        await expect(rows).toHaveCount(listed);

        const demo = rows.filter({ hasText: 'Untitled Demo (rough)' });
        await demo.getByRole('button', { name: 'Song…' }).click();
        const songDialog = page.getByRole('dialog', { name: 'Match to a song' });
        await songDialog.getByRole('combobox').fill('Song 5');
        await page.getByRole('option', { name: 'Song 5' }).click();
        await songDialog.getByRole('button', { name: 'Match', exact: true }).click();
        await expect(toast(page, 'Matched to Song 5.')).toBeVisible();
        await expect(demo).toHaveCount(0);

        const left = await rows.count();
        await rows.first().getByRole('button', { name: 'Ignore' }).click();
        await expect(rows).toHaveCount(left - 1);
        await expect(page.getByText('1 ignored, 1 photo or carousel.')).toBeVisible();
        await toast(page, 'Ignored.').getByRole('button', { name: 'Undo' }).click();
        await expect(rows).toHaveCount(left);

        await expect(page.getByRole('heading', { name: 'Posted, not ticked' })).toBeVisible();
        const marks = page.getByRole('button', { name: 'Mark as published' });
        const marked = await marks.count();
        await marks.first().click();
        await expect(marks).toHaveCount(marked - 1);

        for (const [tab, headings] of [
            ['All platforms', ['Last 28 days', 'By month posted']],
            ['By platform', ['Overview', 'Progression']],
            ['Videos', ['By series', 'By song', 'Videos']],
            ['Spotify', ['Overview', 'Progression', 'Spotify, songs']],
        ] as const) {
            await statsTab(page, tab).click();
            for (const name of headings) {
                await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
            }
        }
        const overview = page.getByRole('region', { name: 'Overview, Spotify' });
        await expect(overview).toContainText('the 28 days to Wed 20 Oct');
        await expect(overview.getByRole('row').filter({ hasText: 'Streams' })).toContainText('25 of 28 days in the files');

        await statsTab(page, 'Videos').click();
        await expect(page.getByRole('region', { name: 'By series, Instagram' })).toContainText('No series');
        await expect(page.getByRole('region', { name: 'By song, TikTok' })).toBeVisible();

        await statsTab(page, 'All platforms').click();
        await expect(page).not.toHaveURL(/view=/u);
        const together = page.getByRole('region', { name: 'Last 28 days, all platforms' });
        await expect(together).toContainText('TikTok as of');
        await expect(together.getByRole('row').filter({ hasText: 'Total views' })).toBeVisible();
        const combined = page.getByRole('group', { name: 'Total views by month posted', exact: false });
        const total = page.locator('figure').filter({ has: combined }).locator('[aria-live]');
        await combined.focus();
        await expect(total).toContainText('Oct 2027, Total views:');
        await expect(total).toContainText('TikTok');
        await page.keyboard.press('Home');
        await expect(total).not.toContainText('Oct 2027');
        await page.getByRole('combobox', { name: 'Figure' }).click();
        await page.getByRole('option', { name: 'Engagement' }).click();
        const rates = page.getByRole('group', { name: 'Engagement by month posted', exact: false });
        await rates.locator('svg g').last().hover();
        await expect(page.locator('figure').filter({ has: rates }).locator('[aria-live]')).toContainText('Oct 2027, Engagement:');

        await statsTab(page, 'By platform').click();
        const months = page.getByRole('group', { name: 'Instagram, median views by month.', exact: false });
        await months.focus();
        const monthly = page.locator('figure').filter({ has: months }).locator('[aria-live]');
        await expect(monthly).toContainText('Oct 2027');
        await page.keyboard.press('Home');
        await expect(monthly).not.toContainText('Oct 2027');

        await statsTab(page, 'Spotify').click();
        const daily = page.getByRole('group', { name: 'Streams per day.', exact: false });
        const readout = page.locator('figure').filter({ has: daily }).locator('[aria-live]');
        await daily.focus();
        await expect(readout).toContainText('Wed 20 Oct: ');
        await page.keyboard.press('ArrowLeft');
        await expect(readout).toContainText('Tue 19 Oct: ');
        for (let week = 0; week < 6; week += 1) {
            await page.keyboard.press('PageUp');
        }
        await expect(readout).toContainText('Tue 7 Sep: not in the files.');
        await page.getByRole('combobox', { name: 'Figure' }).click();
        await page.getByRole('option', { name: 'Followers' }).click();
        await expect(page.getByRole('group', { name: 'Followers per day.', exact: false })).toBeVisible();

        await statsTab(page, 'Videos').click();
        const videos = page.getByRole('region', { name: 'Videos', exact: true }).first();
        const table = videos.getByRole('table');
        await expect(videos).toContainText('Instagram as of Sun 17 Oct');
        const bodyRows = table.locator('tbody tr');
        await expect(bodyRows).toHaveCount(20);
        await videos.getByRole('button', { name: 'Show more' }).click();
        expect(await bodyRows.count()).toBeGreaterThan(20);
        const more = videos.getByRole('button', { name: 'Show more' });
        while ((await more.count()) > 0) {
            await more.press('Enter');
        }
        await expect(videos.getByText(/\d+ of \d+ shown/)).toBeFocused();
        await videos.getByRole('combobox', { name: 'Platform' }).click();
        await page.getByRole('option', { name: 'TikTok' }).click();
        await expect(bodyRows).toHaveCount(20);
        await expect(table.getByRole('columnheader', { name: 'Likes' })).toBeVisible();
        await expect(table.getByRole('columnheader', { name: 'Saves' })).toHaveCount(0);
        await table.getByRole('button', { name: 'Views' }).click();
        await expect(table.getByRole('columnheader', { name: 'Views' })).toHaveAttribute('aria-sort', 'descending');
        const views = async (): Promise<number[]> =>
            (await bodyRows.locator('td:nth-child(5)').allInnerTexts()).map((value) => Number(value.replaceAll(',', '')));
        const descending = await views();
        expect(descending).toEqual([...descending].sort((a, b) => b - a));
        await table.getByRole('button', { name: 'Views' }).click();
        const ascending = await views();
        expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
        await expect(page.getByText('Engagement: Instagram, comments', { exact: false })).toBeVisible();
        await statsTab(page, 'Spotify').click();
        const spotify = page.getByRole('region', { name: 'Spotify, songs' });
        await expect(spotify.getByRole('rowheader', { name: 'Life’s So Fucked Up' })).toBeVisible();
        await expect(spotify.getByRole('row').filter({ hasText: 'Life’s So Fucked Up' })).toContainText('3,412');

        await openPage(page, `#/releases/${ids.single}`);
        const results = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Results', exact: true }) });
        await expect(results).toContainText('Spotify, 28 days as of Fri 22 Oct: 3,412 streams, 1,980 listeners, 288 saves.');
        await expect(results).toContainText('Includes 1 song also on Untitled EP.');
        await expect(results).toContainText('First four weeks: 7,490 streams and 37 new followers.');
        await expect(results).toContainText('No YouTube Shorts file covers this release yet.');

        await openPage(page, `#/songs/${ids.songs.lsfu}`);
        await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
        await expect(page.getByText('Latest posts')).toBeVisible();

        await openPage(page, `#/releases/${ids.single}?tab=plan`);
        await page.getByRole('button', { name: 'Review the songs…' }).click();
        const review = page.getByRole('dialog', { name: 'Promotion review: Life’s So Fucked Up' });
        await expect(review).toBeVisible();
        await expect(review.getByText('Twelve weeks after Fri 30 Jul.', { exact: false })).toBeVisible();
        await expect(review.getByText('No YouTube Shorts file covers this period yet.', { exact: false })).toBeVisible();
        await review.getByRole('button', { name: 'Stop promoting' }).click();
        await expect(review.getByRole('button', { name: 'Keep in rotation' })).toBeVisible();
        await review.getByRole('button', { name: 'Keep in rotation' }).click();
        await expect(review.getByText('Stays in rotation.')).toBeVisible();
        await review.getByRole('button', { name: 'Tick “Promotion reviewed, song by song”' }).click();
        await expect(review.getByRole('button', { name: /^Tick/u })).toBeHidden();
        await review.getByRole('button', { name: 'Close', exact: true }).last().click();

        await openPage(page, '#/publishing?tab=stats');
        await statsTab(page, 'Files').click();
        const file = page.getByRole('listitem').filter({ hasText: 'injust-songs-28day.csv' });
        await file.getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Remove import…' }).click();
        await page.getByRole('alertdialog', { name: 'Remove this import?' }).getByRole('button', { name: 'Remove import' }).click();
        await expect(toast(page, 'Removed the import.')).toBeVisible();
        await statsTab(page, 'Spotify').click();
        await expect(page.getByRole('region', { name: 'Overview, Spotify' })).toBeVisible();
        await expect(page.getByRole('region', { name: 'Spotify, songs' })).toBeHidden();

        expect(fingerprint(statsPaths(files))).toEqual(before);
    } finally {
        await close(current);
    }
});

test('the Stats tabs leave out what has nothing to show, keep the tab in the URL and open on a row link', async () => {
    test.setTimeout(120_000);
    const current = await world();
    const { app, page, files } = current;
    try {
        const tabs = page.getByRole('tablist', { name: 'Stats views' }).getByRole('tab');
        const importOnly = async (path: string): Promise<void> => {
            await answerDialogs(app, [path]);
            await page.getByRole('button', { name: 'Import stats files…' }).first().click();
            await page.getByRole('dialog', { name: 'Import stats files' }).getByRole('button', { name: 'Import 1 file' }).click();
        };
        await openPage(page, '#/publishing?tab=stats');
        await expect(page.getByText('No stats imported yet.', { exact: false })).toBeVisible();
        await expect(tabs).toHaveCount(0);

        await importOnly(files.songs);
        await expect(page.getByRole('heading', { name: 'To match' })).toBeFocused();
        await expect(tabs).toHaveText([/^Spotify$/u, /^Files\s*1 to match$/u]);
        await statsTab(page, 'Files').press('ArrowLeft');
        await expect(statsTab(page, 'Spotify')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(statsTab(page, 'Spotify')).toHaveAttribute('aria-selected', 'true');
        await expect(page).not.toHaveURL(/view=/u);
        await statsTab(page, 'Files').click();
        await page.reload();
        await expect(statsTab(page, 'Files')).toHaveAttribute('aria-selected', 'true');
        for (const unknown of ['videos', 'nope']) {
            await openPage(page, `#/publishing?tab=stats&view=${unknown}`);
            await expect(statsTab(page, 'Spotify')).toHaveAttribute('aria-selected', 'true');
        }
        await statsTab(page, 'Files').click();
        const rowId = (await page.locator('[data-stat-row]').first().getAttribute('id')) ?? '';
        await openPage(page, `#/publishing?tab=stats&view=nope#${rowId}`);
        await expect(statsTab(page, 'Files')).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator(`#${rowId}`)).toBeFocused();

        const file = page.getByRole('listitem').filter({ hasText: 'injust-songs-28day.csv' });
        await file.getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Remove import…' }).click();
        await page.getByRole('alertdialog', { name: 'Remove this import?' }).getByRole('button', { name: 'Remove import' }).click();
        await expect(tabs).toHaveCount(0);

        await openPage(page, '#/publishing?tab=plan');
        await answerDialogs(app, [files.tiktok]);
        await clickMenuLabel(app, 'Import Stats Files…');
        await page.getByRole('dialog', { name: 'Import stats files' }).getByRole('button', { name: 'Import 1 file' }).click();
        await expect(page.getByRole('heading', { name: 'Last 28 days', exact: true })).toBeFocused();
        await expect(tabs).toHaveText([/^All platforms$/u, /^By platform$/u, /^Videos$/u, /^Files$/u]);
        await expect(statsTab(page, 'All platforms')).toHaveAttribute('aria-selected', 'true');

        await app.evaluate(({ BrowserWindow }) => {
            BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
        });
        await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(720);
        const tabList = page.getByRole('tablist', { name: 'Stats views' });
        const top = async (): Promise<number> => (await tabList.boundingBox())?.y ?? Number.POSITIVE_INFINITY;
        await tabList.evaluate((element) => {
            element.scrollIntoView({ block: 'start' });
        });
        const scrolled = await top();
        expect(scrolled).toBeLessThan(150);
        await statsTab(page, 'Videos').click();
        await expect(page.getByRole('heading', { name: 'By series' })).toBeVisible();
        expect(await top()).toBeCloseTo(scrolled, 0);
    } finally {
        await close(current);
    }
});

test('File › Import Stats Files… opens Publishing › Stats and its file dialog, and ⌘⌥1 to ⌘⌥3 switch the tabs', async () => {
    test.setTimeout(90_000);
    const current = await world();
    const { app, page, files } = current;
    try {
        await openPage(page, '#/songs');
        await expect(page.getByRole('heading', { level: 1, name: 'Songs' })).toBeVisible();
        await answerDialogs(app, [files.songs]);
        await clickMenuLabel(app, 'Import Stats Files…');
        const dialog = page.getByRole('dialog', { name: 'Import stats files' });
        await expect(dialog.getByText('1 file. Nothing in it is changed.')).toBeVisible();
        await expect(dialog.getByText('Spotify songs table')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Stats' })).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Meta+Alt+1');
        await expect(page.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Meta+Alt+2');
        await expect(page.getByRole('tab', { name: /^Footage/u })).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Meta+Alt+3');
        await expect(page.getByRole('tab', { name: 'Stats' })).toHaveAttribute('aria-selected', 'true');
        expect(await page.locator('video, audio').count()).toBe(0);
    } finally {
        await close(current);
    }
});

test('at the minimum window, the import and review dialogs keep their buttons on screen (S2)', async () => {
    test.setTimeout(90_000);
    const current = await world();
    const { app, page, files, ids } = current;
    try {
        await call(page, 'choose-language', { language: 'fr' });
        await page.reload();
        await app.evaluate(({ BrowserWindow }) => {
            BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
        });
        const within = async (name: string, buttons: readonly string[]): Promise<void> => {
            const dialog = page.getByRole('dialog', { name });
            await expect(dialog).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
            for (const button of buttons) {
                const box = await dialog.getByRole('button', { name: button, exact: true }).last().boundingBox();
                expect(box === null ? Number.POSITIVE_INFINITY : box.y + box.height, `${name} ${button}`).toBeLessThanOrEqual(560);
            }
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
        };
        await openPage(page, '#/publishing?tab=stats');
        await answerDialogs(app, statsPaths(files));
        await page.getByRole('button', { name: 'Importer des fichiers de stats…' }).first().click();
        await within('Importer des fichiers de stats', ['Annuler', 'Importer 4 fichiers']);
        await openPage(page, `#/releases/${ids.single}?tab=plan`);
        await page.getByRole('button', { name: 'Faire le bilan des titres…' }).click();
        await within('Bilan de promotion', ['Fermer']);
    } finally {
        await close(current);
    }
});

test('a YouTube Shorts only catalogue reads “—” for interactions, never zero', async () => {
    test.setTimeout(90_000);
    const current = await world();
    const { app, page } = current;
    try {
        await openPage(page, '#/publishing?tab=stats');
        await answerDialogs(app, [join(process.cwd(), 'tests/support/stats/youtube/Table data.csv')]);
        await page.getByRole('button', { name: 'Import stats files…' }).first().click();
        await page.getByRole('dialog', { name: 'Import stats files' }).getByRole('button', { name: 'Import 1 file' }).click();
        await statsTab(page, 'All platforms').click();
        await page.getByRole('combobox', { name: 'Figure' }).click();
        await page.getByRole('option', { name: 'Interactions' }).click();
        const chart = page.getByRole('group', { name: 'Interactions by month posted', exact: false });
        const figure = page.locator('figure').filter({ has: chart });
        await expect(figure.locator('[aria-live]')).toContainText(': — combined. YouTube Shorts —.');
        await expect(figure).not.toContainText('Up to');
    } finally {
        await close(current);
    }
});
