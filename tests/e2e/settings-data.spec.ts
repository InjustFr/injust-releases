import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, launch, mainWindow, test } from './support/app';
import { answerDialogs, call, clickMenuItem, toast } from './support/helpers';

test('backups are turned on in Settings, written to the chosen folder, and run from the menu', async ({ app, page, sandbox }) => {
    const folder = join(sandbox.home, 'Nextcloud', 'Injust', 'injust-releases-backup');
    mkdirSync(folder, { recursive: true });
    await page.getByRole('link', { name: 'Settings' }).click();
    const backups = page.getByRole('region', { name: 'Backups' });
    await expect(backups).toContainText('No folder chosen yet.');
    await expect(backups.getByRole('button', { name: 'Back up now' })).toBeDisabled();

    await answerDialogs(app, [folder]);
    await backups.getByRole('switch', { name: 'Back up automatically' }).click();
    await expect(backups.getByRole('switch', { name: 'Back up automatically' })).toHaveAttribute('aria-checked', 'true');
    await expect(backups).toContainText('Nextcloud › Injust › injust-releases-backup');
    await expect(backups).toContainText('No backup yet.');

    await backups.getByRole('button', { name: 'Back up now' }).click();
    await expect(toast(page, 'Backed up to Nextcloud › Injust › injust-releases-backup.')).toBeVisible();
    await expect(backups).toContainText(/Last backup today at \d\d:\d\d\./);
    expect(readdirSync(folder)).toEqual(['injust-releases-2026-10-08.json']);

    await backups.getByRole('switch', { name: 'Back up automatically' }).click();
    await expect(backups.getByRole('switch', { name: 'Back up automatically' })).toHaveAttribute('aria-checked', 'false');
    await clickMenuItem(app, 'Shift+CmdOrCtrl+B');
    await expect(toast(page, 'Choose a backup folder first.')).toBeVisible();
});

test('the data is exported from Settings and restored after a confirmation and a restart', async ({ app, page, sandbox }) => {
    await call(page, 'create-song', { title: 'Break Me' });
    await page.getByRole('link', { name: 'Settings' }).click();
    const data = page.getByRole('region', { name: 'Data' });
    await expect(data).toContainText('injust-releases.sqlite');

    const exported = join(sandbox.root, 'injust-releases-export-2026-10-08.json');
    await answerDialogs(app, [exported]);
    await data.getByRole('button', { name: 'Export data…' }).click();
    await expect(toast(page, 'Exported 15 rows to injust-releases-export-2026-10-08.json.')).toBeVisible();
    expect(existsSync(exported)).toBe(true);
    await call(page, 'create-song', { title: 'Written after the export' });

    await data.getByRole('button', { name: 'Restore from export…' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Restore from an export?' });
    await expect(confirm).toContainText('Your current data is kept in a snapshot first');
    const exited = app.waitForEvent('close');
    await confirm.getByRole('button', { name: 'Choose an export…' }).click();
    await exited;

    const again = await launch(sandbox);
    try {
        const restored = await mainWindow(again);
        await expect(toast(restored, 'Your data was restored from the export: 15 rows.')).toBeVisible();
        expect((await call(restored, 'list-songs', {})).songs.map((song) => song.title)).toEqual(['Break Me']);
    } finally {
        await again.close();
    }
});

test('the shortcuts sheet opens with ? and from the Help menu, and Link Files follows the page', async ({ app, page }) => {
    await page.locator('#main').focus();
    await page.keyboard.press('?');
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(sheet.getByRole('region', { name: 'Everywhere' })).toContainText('Import song folders');
    await expect(sheet.getByRole('region', { name: 'Player' })).toContainText('Listen to B');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await clickMenuItem(app, 'CmdOrCtrl+/');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');

    const linkFiles = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('link-files')?.enabled ?? null);
    await expect.poll(linkFiles).toBe(false);
    const song = await call(page, 'create-song', { title: 'Break Me' });
    await page.evaluate((id) => {
        window.location.hash = `#/songs/${id}`;
    }, song.id);
    await expect(page.getByRole('heading', { level: 1, name: 'Break Me' })).toBeVisible();
    await expect.poll(linkFiles).toBe(true);
    await page.getByRole('link', { name: 'Songs', exact: true }).click();
    await expect.poll(linkFiles).toBe(false);
});
