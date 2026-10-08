import { expect, launch, mainWindow, test } from './support/app';
import { call } from './support/helpers';

test('French is kept across a relaunch, and the plan speaks it (A1)', async ({ app, page, sandbox }) => {
    const { id } = await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null });
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Français' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();

    await app.close();
    const again = await launch(sandbox);
    try {
        const relaunched = await mainWindow(again);
        await expect(relaunched.getByRole('link', { name: 'Sorties' })).toBeVisible();
        expect(await relaunched.evaluate(() => document.documentElement.lang)).toBe('fr');
        await relaunched.evaluate((target) => {
            window.location.hash = target;
        }, `#/releases/${id}?tab=plan`);
        await expect(relaunched.getByRole('heading', { level: 1, name: 'Untitled EP' })).toBeVisible();
        await expect(relaunched.locator('[data-plan-row]').filter({ hasText: 'Envoyé sur DistroKid' })).toBeVisible();
        const menu = await again.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((item) => item.label) ?? []);
        expect(menu).toContain('Fichier');
    } finally {
        await again.close();
    }
});
