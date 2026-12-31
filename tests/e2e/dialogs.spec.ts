import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './support/app';
import { answerDialogs, call, clickMenuItem } from './support/helpers';
import { writeShootFolder } from './support/footage';

async function openRelease(page: Page, query = ''): Promise<string> {
    const { id } = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${id}${query}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled EP' })).toBeVisible();
    return id;
}

test('a dialog opened from a ⋯ menu gives the focus back to the menu button (§5.7)', async ({ page }) => {
    await openRelease(page);
    const more = page.locator('#strip-actions').getByRole('button', { name: 'More actions' });
    for (const [item, dialog] of [
        ['Delete release…', page.getByRole('alertdialog', { name: 'Delete Untitled EP?' })],
        ['Edit release…', page.getByRole('dialog', { name: 'Edit release' })],
    ] as const) {
        await more.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: item }).press('Enter');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(more).toBeFocused();
    }
});

test('at the minimum window, a long French dialog keeps its buttons on screen, and the calendar opens on today (S2, §10.20)', async ({
    app,
    page,
}) => {
    await call(page, 'choose-language', { language: 'fr' });
    await page.reload();
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    await clickMenuItem(app, 'Shift+CmdOrCtrl+N');
    const dialog = page.getByRole('dialog', { name: 'Nouvelle sortie' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Créer la sortie' }).click();
    await expect(dialog.getByText('Obligatoire.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Pas de date' }).click();
    await expect(page.locator('[data-reka-calendar-cell-trigger][data-value="2026-10-08"]')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(dialog.getByText('C’est un mercredi.', { exact: false })).toBeVisible();
    await expect(dialog.getByText('Cette date est passée', { exact: false })).toBeVisible();
    for (const name of ['Annuler', 'Créer la sortie']) {
        const box = await dialog.getByRole('button', { name, exact: true }).boundingBox();
        expect(box === null ? Number.POSITIVE_INFINITY : box.y + box.height, name).toBeLessThanOrEqual(560);
    }
});

test('the release tabs move the focus into the content, never onto an invisible panel', async ({ page }) => {
    await openRelease(page);
    await page.getByRole('tab', { name: /Overview/ }).focus();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).not.toBe('tabpanel');
});

test('a step opened from What’s next is marked, and the Phases view explains itself', async ({ page }) => {
    const id = await openRelease(page);
    const release = await call(page, 'show-release', { id });
    const step = release.plan.steps.find((candidate) => candidate.templateKey === 'distrokid_upload') ?? release.plan.steps[0];
    await page.evaluate(
        ([releaseId, stepId]) => {
            window.location.hash = `#/releases/${releaseId}?tab=plan#step-${stepId}`;
        },
        [id, step?.id ?? ''] as const,
    );
    const row = page.locator(`#step-${step?.id ?? ''}`);
    await expect(row).toBeFocused();
    await expect(row).toHaveAttribute('data-target', '');
    await expect(page.getByText('Each heavy rule closes a week.', { exact: false })).toBeVisible();
    await page.locator('.release-page__segment', { hasText: 'Phases' }).click();
    await expect(page.getByText('Grouped by phase, each step with its offset from release day.')).toBeVisible();
    await expect(page.getByText('Each heavy rule closes a week.', { exact: false })).toBeHidden();
});

test('the Files tab finds files in the library folder, through a menu when there are several', async ({ page, sandbox }) => {
    const music = join(sandbox.root, 'Music');
    const nextcloud = join(sandbox.root, 'Nextcloud');
    mkdirSync(music);
    mkdirSync(nextcloud);
    await call(page, 'add-library-root', { path: nextcloud, name: 'Nextcloud' });
    await openRelease(page, '?tab=files');
    await page.getByRole('button', { name: 'Find files in Nextcloud' }).click();
    const suggestions = page.getByRole('dialog', { name: 'Files in Nextcloud for your songs and releases' });
    await expect(suggestions).toBeVisible();
    await page.keyboard.press('Escape');
    await call(page, 'add-library-root', { path: music, name: 'Music' });
    await page.reload();
    await page.getByRole('button', { name: 'Find files' }).click();
    await page.getByRole('menuitem', { name: 'Find files in Music' }).click();
    await expect(page.getByRole('dialog', { name: 'Files in Music for your songs and releases' })).toBeVisible();
});

test('the compact title of a song page is inked like its heading', async ({ app, page }) => {
    const { id } = await call(page, 'create-song', { title: 'Break Me' });
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    await page.evaluate((songId) => {
        window.location.hash = `#/songs/${songId}`;
    }, id);
    await expect(page.getByRole('heading', { level: 1, name: 'Break Me' })).toBeVisible();
    await page.evaluate(() => {
        document.getElementById('main')?.scrollTo({ top: 100_000 });
    });
    const compact = page.locator('.titlebar__title--visible .ink');
    await expect(compact).toHaveText('Break Me');
    expect(await compact.evaluate((element) => getComputedStyle(element).getPropertyValue('--ink'))).not.toBe('');
});

test('at the minimum window, the post editor and the promote and stop dialogs keep their buttons on screen (S2)', async ({ app, page }) => {
    const song = await call(page, 'create-song', { title: 'Darkest Memories' });
    await call(page, 'start-promotion', { songId: song.id, on: '2026-10-08' });
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    await page.evaluate(() => {
        window.location.hash = '#/publishing';
    });
    await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
    const within = async (name: string, buttons: readonly string[]): Promise<void> => {
        const dialog = page.getByRole('dialog', { name });
        await expect(dialog).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        for (const button of buttons) {
            const box = await dialog.getByRole('button', { name: button, exact: true }).boundingBox();
            expect(box === null ? Number.POSITIVE_INFINITY : box.y + box.height, `${name} ${button}`).toBeLessThanOrEqual(560);
        }
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    };
    await page.locator('[data-post-row]').first().focus();
    await page.keyboard.press('Enter');
    await within('Edit post', ['Cancel', 'Save']);
    await page.getByRole('button', { name: 'Promote a song…' }).click();
    await within('Promote a song', ['Cancel', 'Promote']);
    await page.locator('.rotation').getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Stop promoting on…' }).click();
    await within('Stop promoting Darkest Memories', ['Cancel', 'Stop promoting']);
    await page.keyboard.press('n');
    await within('Add a post', ['Cancel', 'Add post']);
});

test('at the minimum window, the release sheet’s dialogs keep their buttons on screen (S2)', async ({ app, page }) => {
    const release = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
    const song = (await call(page, 'add-new-song-to-release', { releaseId: release.id, title: 'She Needs Help' })).tracks[0]?.song.id ?? '';
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    const within = async (name: string, buttons: readonly string[]): Promise<void> => {
        const dialog = page.getByRole('dialog', { name });
        await expect(dialog).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
        for (const button of buttons) {
            const box = await dialog.getByRole('button', { name: button, exact: true }).boundingBox();
            expect(box === null ? Number.POSITIVE_INFINITY : box.y + box.height, `${name} ${button}`).toBeLessThanOrEqual(560);
        }
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    };
    await page.evaluate((id) => {
        window.location.hash = `#/songs/${id}`;
    }, song);
    await page.getByRole('button', { name: 'Edit release info…' }).click();
    await within('Release info: She Needs Help', ['Cancel', 'Save']);
    await page.getByRole('button', { name: 'Edit credits…' }).click();
    const credits = page.getByRole('dialog', { name: 'Credits: She Needs Help' });
    await expect(credits).toBeVisible();
    await credits.getByRole('button', { name: 'Add a writer' }).click();
    await credits.getByRole('button', { name: 'Add a credit' }).click();
    await credits.getByRole('button', { name: 'Credit yourself…' }).click();
    await within('Credit yourself', ['Cancel', 'Add these roles']);
    await within('Credits: She Needs Help', ['Cancel', 'Save']);
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Mark as declared to SACEM…' }).click();
    await within('Declared to SACEM: She Needs Help', ['Cancel', 'Mark as declared']);
    await page.evaluate((id) => {
        window.location.hash = `#/releases/${id}?tab=sheet`;
    }, release.id);
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Edit genres…' }).click();
    await within('Genres: Untitled EP', ['Cancel', 'Save']);
    await page.evaluate(() => {
        window.location.hash = '#/settings';
    });
    await page.getByRole('button', { name: 'Add a person…' }).click();
    await within('Add a person', ['Cancel', 'Add']);
});

test('at the minimum window, the clip import, pick, tag and mark-used dialogs keep their buttons on screen (S2)', async ({
    app,
    page,
    sandbox,
}) => {
    const song = await call(page, 'create-song', { title: 'She Needs Help' });
    await call(page, 'start-promotion', { songId: song.id, on: '2026-10-08' });
    const folder = writeShootFolder(sandbox);
    await answerDialogs(app, [folder]);
    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    const within = async (name: string | RegExp, buttons: readonly string[]): Promise<void> => {
        const dialog = page.getByRole('dialog', { name });
        await expect(dialog).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        for (const button of buttons) {
            const box = await dialog.getByRole('button', { name: button, exact: true }).boundingBox();
            expect(box === null ? Number.POSITIVE_INFINITY : box.y + box.height, `${String(name)} ${button}`).toBeLessThanOrEqual(560);
        }
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    };
    await page.evaluate((id) => {
        window.location.hash = `#/songs/${id}`;
    }, song.id);
    await page.locator('.song-footage').getByRole('button', { name: 'Import clips…' }).click();
    await expect(
        page.getByRole('dialog', { name: 'Import clips: She Needs Help' }).getByRole('button', { name: 'Import 5 clips' }),
    ).toBeVisible();
    await within('Import clips: She Needs Help', ['Cancel', 'Import 5 clips']);
    await page.locator('.song-footage').getByRole('button', { name: 'Import clips…' }).click();
    await page.getByRole('dialog', { name: 'Import clips: She Needs Help' }).getByRole('button', { name: 'Import 5 clips' }).click();
    await page.getByRole('dialog', { name: 'Import clips: She Needs Help' }).getByRole('button', { name: 'Done' }).click();

    await page.evaluate(() => {
        window.location.hash = '#/publishing?tab=footage';
    });
    const row = page.locator('[data-clip-row]').filter({ hasText: 'snh_gtr_take1.mov' });
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Tag…' }).click();
    await within('Tag snh_gtr_take1.mov', ['Cancel', 'Save']);
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Mark as used…' }).click();
    await within('Mark snh_gtr_take1.mov as used', ['Cancel', 'Mark as used']);
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Pick for a post…' }).click();
    await within('Pick snh_gtr_take1.mov for a post', ['Cancel', 'Pick']);

    await page.getByRole('tab', { name: 'Plan' }).click();
    await page.locator('[data-post-row]').first().getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Pick clips…' }).click();
    await within(/^Pick clips: /u, ['Cancel', 'Pick 0 clips']);
});

test('a message can be used while a dialog is open, which stays open and keeps the focus', async ({ app, page }) => {
    const { id } = await call(page, 'create-song', { title: 'She Needs Help' });
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/songs/${id}`);
    const saveInfo = async (publisher: string): Promise<void> => {
        await page.getByRole('button', { name: 'Edit release info…' }).click();
        const info = page.getByRole('dialog', { name: 'Release info: She Needs Help' });
        await info.getByRole('textbox', { name: 'Publisher' }).fill(publisher);
        await info.getByRole('button', { name: 'Save' }).click();
        await expect(info).toBeHidden();
    };
    await saveInfo('Acme');
    const message = page.getByTestId('toast');
    await expect(message).toHaveCount(1);
    await clickMenuItem(app, 'Shift+CmdOrCtrl+N');
    const dialog = page.getByRole('dialog', { name: 'New release' });
    await expect(dialog).toBeVisible();
    const keptFocus = () => expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await message.getByRole('button', { name: 'Undo', includeHidden: true }).click();
    await expect.poll(async () => (await call(page, 'show-song', { id })).metadata.publisher).toBeNull();
    await expect(dialog).toBeVisible();
    await keptFocus();

    await page.keyboard.press('Escape');
    await saveInfo('Acme');
    await clickMenuItem(app, 'Shift+CmdOrCtrl+N');
    await message.getByRole('button', { name: 'Dismiss', includeHidden: true }).click();
    await expect(message).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await keptFocus();
});
