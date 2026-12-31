import type { ElectronApplication, Page } from '@playwright/test';
import { expect, test } from './support/app';
import { call, toast } from './support/helpers';

async function createEp(page: Page, title: string, day: RegExp, label: string): Promise<void> {
    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('button', { name: 'New release' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await dialog.getByRole('textbox', { name: 'Title' }).fill(title);
    await dialog.getByRole('radio', { name: /^EP/ }).click();
    await dialog.getByRole('button', { name: 'No date' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: day }).click();
    await expect(dialog.getByRole('button', { name: label })).toBeVisible();
    await dialog.getByRole('button', { name: 'Create release' }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

async function addNewSongs(page: Page, release: string, titles: string[]): Promise<void> {
    await page.getByRole('figure').getByRole('button', { name: 'Add songs' }).click();
    const input = page.getByRole('combobox', { name: `Add songs to ${release}` });
    for (const title of titles) {
        await input.fill(title);
        await page.getByRole('option', { name: `Add “${title}” as a new song` }).click();
        await expect(page.getByRole('list', { name: 'Tracklist' }).getByRole('link', { name: title })).toBeVisible();
    }
    await input.press('Escape');
    await input.press('Escape');
}

async function refresh(app: ElectronApplication): Promise<void> {
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.webContents.send('injust:event', { type: 'focus' });
    });
}

test('a track marked as single gets its own plan and shows on the singles shelf', async ({ app, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await createEp(page, 'Untitled EP', /18 December 2026/, 'Fri 18 Dec 2026');
    await addNewSongs(page, 'Untitled EP', ['Life’s So Fucked Up', 'She Needs Help']);
    const tracklist = page.getByRole('list', { name: 'Tracklist' });
    await expect(tracklist.getByRole('listitem')).toHaveCount(2);
    await expect(page.getByText('EP of 2 songs, out Friday 18 December 2026, in 71 days.', { exact: false })).toBeVisible();
    const title = tracklist.getByRole('link', { name: 'Life’s So Fucked Up' }).locator('.ink');
    const transitions = await title.evaluateHandle((ink) => {
        const durations: number[] = [];
        ink.addEventListener('transitionend', (event) => {
            if (event instanceof TransitionEvent) {
                durations.push(event.elapsedTime);
            }
        });
        return durations;
    });

    await page.evaluate(async () => {
        const release = await window.injust.invoke('list-songs', {});
        if (!release.ok) {
            throw new Error(release.error.type);
        }
        const song = release.data.songs.find((entry) => entry.title === 'Life’s So Fucked Up');
        await window.injust.invoke('complete-song-stages', { songId: song?.id ?? '' });
    });
    await refresh(app);
    await expect(tracklist.getByRole('listitem').filter({ hasText: 'Life’s So Fucked Up' })).toContainText('No final master linked');
    await expect.poll(() => transitions.evaluate((durations) => durations.length)).toBeGreaterThan(0);
    expect(Math.max(...(await transitions.jsonValue()))).toBeLessThan(0.001);
    await expect(title).toHaveCSS('font-weight', '750');
    await expect(tracklist.getByRole('link', { name: 'She Needs Help' }).locator('.ink')).toHaveCSS('font-weight', '250');

    await page.getByRole('button', { name: 'Mark a track as single' }).click();
    await page.getByRole('menuitem', { name: 'Life’s So Fucked Up' }).click();
    const dialog = page.getByRole('dialog', { name: 'Release Life’s So Fucked Up as a single' });
    await expect(dialog.getByRole('button', { name: 'Fri 30 Oct 2026' })).toBeVisible();
    await expect(dialog.getByText('The lead single slot of Untitled EP: 7 weeks before the EP.')).toBeVisible();
    await expect(dialog.getByText('The single gets its own release plan of 29 steps.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Mark as single' }).click();
    await expect(dialog).toBeHidden();
    const toast = page.getByTestId('toast').filter({ hasText: 'Life’s So Fucked Up is now a single, out Fri 30 Oct 2026.' });
    await expect(toast).toBeVisible();
    await expect(tracklist.getByRole('listitem').first()).toContainText('Single, Fri 30 Oct.');

    const sidebar = page.getByRole('navigation', { name: 'Navigation' });
    await sidebar.getByRole('link', { name: 'Releases', exact: true }).click();
    const singles = page.getByRole('region', { name: 'Singles' });
    const sleeve = singles.getByRole('link', { name: /Life’s So Fucked Up/ });
    await expect(sleeve).toContainText('Single, Fri 30 Oct 2026');
    await expect(singles.getByRole('listitem').filter({ hasText: 'Life’s So Fucked Up' })).toContainText('From Untitled EP');

    await sleeve.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Life’s So Fucked Up' })).toBeVisible();
    await expect(
        page.getByText('Single from Untitled EP, out Friday 30 October 2026, 7 weeks before the EP.', { exact: false }),
    ).toBeVisible();
    await page.getByRole('tab', { name: /^Plan/ }).click();
    await expect(page.locator('[data-plan-row]')).toHaveCount(29);
    await expect(page.getByRole('separator', { name: /^Today, Thu 8 Oct\./ })).toBeVisible();

    await page.getByRole('tab', { name: 'Overview' }).click();
    await page.getByRole('link', { name: 'Untitled EP' }).first().click();
    await page.getByRole('tab', { name: /^Plan/ }).click();
    const lead = page.locator('[data-plan-row]').filter({ hasText: 'Lead single out' });
    await expect(lead).toContainText('Life’s So Fucked Up, out Fri 30 Oct 2026.');
});

test('changing the release date moves the plan, and done steps stay done', async ({ app, page }) => {
    await createEp(page, 'Darkest Memories', /18 December 2026/, 'Fri 18 Dec 2026');
    await page.getByRole('tab', { name: /^Plan/ }).click();

    const brief = page.locator('[data-plan-row]').filter({ hasText: 'Visual brief written' });
    await brief.getByRole('checkbox', { name: 'Visual brief written' }).click();
    await expect(brief.getByRole('checkbox', { name: 'Visual brief written' })).toBeChecked();
    await expect(brief).toContainText('Done Thu 8 Oct');

    const week = (name: string) => page.getByRole('region', { name });
    await expect(week('Week ending Fri 20 Nov, D−28').getByRole('group', { name: 'Spotify editorial pitch sent' })).toBeVisible();

    await page.getByRole('button', { name: 'Change release date' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Change release date' });
    await dialog.getByRole('button', { name: 'Fri 18 Dec 2026' }).click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: /15 January 2027/ }).click();
    await dialog.getByRole('button', { name: 'Change release date' }).click();
    await expect(dialog).toBeHidden();
    await expect(
        page.getByTestId('toast').filter({ hasText: 'Release date moved to Fri 15 Jan 2027. The plan moved with it.' }),
    ).toBeVisible();

    await expect(page.getByText('EP of 0 songs, out Friday 15 January 2027, in 99 days.', { exact: false })).toBeVisible();
    await expect(week('Week ending Fri 18 Dec, D−28').getByRole('group', { name: 'Spotify editorial pitch sent' })).toBeVisible();
    await expect(week('Week ending Fri 20 Nov, D−56').getByRole('group', { name: 'Masters delivered' })).toBeVisible();
    const moved = week('Week ending Fri 9 Oct, D−98').getByRole('group', { name: 'Visual brief written' });
    await expect(moved.getByRole('checkbox', { name: 'Visual brief written' })).toBeChecked();
    await expect(moved).toContainText('Done Thu 8 Oct');
    await expect(page.getByRole('separator', { name: /^Today, Thu 8 Oct\./ })).toBeVisible();

    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    for (const name of ['Overview', /^Plan/, /^Files/]) {
        await page.getByRole('tab', { name }).click();
        await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
        expect(
            await page.evaluate(() => {
                const main = document.getElementById('main');
                return main !== null && main.scrollWidth <= main.clientWidth && document.documentElement.scrollWidth <= window.innerWidth;
            }),
        ).toBe(true);
    }
});

test('deleting a release from its page shows only the confirmation', async ({ page }) => {
    const open = async (id: string, title: string): Promise<void> => {
        await page.evaluate((target) => {
            window.location.hash = target;
        }, `#/releases/${id}`);
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    };
    const askToDelete = async (): Promise<void> => {
        await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Delete release…' }).click();
    };
    const gone = toast(page, 'This release no longer exists.');
    const parent = await call(page, 'create-release', { title: 'Parent EP', type: 'ep', releaseOn: null, tone: null });
    const single = await call(page, 'create-release', { title: 'Lone single', type: 'single', releaseOn: null, tone: null });
    const song = await call(page, 'create-song', { title: 'Lone song' });
    await call(page, 'add-track', { releaseId: parent.id, songId: song.id });
    await call(page, 'add-track', { releaseId: single.id, songId: song.id });
    await call(page, 'attach-single', { id: single.id, parentId: parent.id });

    await open(parent.id, 'Parent EP');
    await open(single.id, 'Lone single');
    await askToDelete();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Lone single' })).toBeVisible();

    await askToDelete();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete single' }).click();
    await expect(toast(page, 'Deleted Lone single.')).toBeVisible();
    await expect(gone).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Parent EP' })).toBeVisible();

    await askToDelete();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete release' }).click();
    await expect(toast(page, 'Deleted Parent EP.')).toBeVisible();
    await expect(gone).toHaveCount(0);

    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${parent.id}`);
    await expect(gone).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
});
