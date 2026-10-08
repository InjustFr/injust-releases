import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, launch, mainWindow, test } from './support/app';

test('the first run suggests the Music and Nextcloud folders, adds them, then opens What’s next', async ({ sandbox }) => {
    mkdirSync(join(sandbox.home, 'Music', 'Injust'), { recursive: true });
    mkdirSync(join(sandbox.home, 'Nextcloud', 'Injust'), { recursive: true });
    const app = await launch(sandbox);
    try {
        const page = await mainWindow(app, { onboard: false });
        await expect(page.getByRole('heading', { level: 1, name: 'injust' })).toBeVisible();
        expect(page.url()).toBe('app://renderer/index.html#/welcome');
        await expect(page.getByRole('navigation', { name: 'Navigation' })).toHaveCount(0);

        const folders = page.getByRole('list', { name: 'Library folders' });
        await expect(folders.getByRole('checkbox', { name: 'Music' })).toBeChecked();
        await expect(folders.getByRole('checkbox', { name: 'Nextcloud' })).toBeChecked();
        await expect(folders.getByText('~/Music/Injust')).toBeVisible();
        await expect(folders.getByText('~/Nextcloud/Injust')).toBeVisible();

        await page.evaluate(() => {
            window.location.hash = '#/songs';
        });
        await expect(page).toHaveURL(/#\/welcome$/);

        await page.getByRole('button', { name: 'Start' }).click();
        await expect(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Import song folders' })).toBeVisible();

        const library = await page.evaluate(async () => {
            const envelope = await window.injust.invoke('show-library', {});
            return envelope.ok ? envelope.data.roots.map((root) => [root.name, root.displayPath]) : [];
        });
        expect(library).toEqual([
            ['Music', '~/Music/Injust'],
            ['Nextcloud', '~/Nextcloud/Injust'],
        ]);
    } finally {
        await app.close();
    }

    const again = await launch(sandbox);
    try {
        const page = await mainWindow(again, { onboard: false });
        await expect(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
    } finally {
        await again.close();
    }
});

test('the first run can skip a suggested folder and choose the language', async ({ sandbox }) => {
    mkdirSync(join(sandbox.home, 'Music', 'Injust'), { recursive: true });
    mkdirSync(join(sandbox.home, 'Nextcloud', 'Injust'), { recursive: true });
    const app = await launch(sandbox);
    try {
        const page = await mainWindow(app, { onboard: false });
        await page.getByRole('checkbox', { name: 'Nextcloud' }).click();
        await page.getByRole('combobox', { name: 'Language' }).click();
        await page.getByRole('option', { name: 'Français' }).click();
        await page.getByRole('button', { name: 'Start' }).click();
        await expect(page.getByRole('heading', { level: 1, name: 'À faire' })).toBeVisible();
        const roots = await page.evaluate(async () => {
            const envelope = await window.injust.invoke('show-library', {});
            return envelope.ok ? envelope.data.roots.map((root) => root.name) : [];
        });
        expect(roots).toEqual(['Music']);
    } finally {
        await app.close();
    }
});
