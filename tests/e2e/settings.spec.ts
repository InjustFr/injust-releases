import { expect, launch, mainWindow, test } from './support/app';

test('appearance follows the choice, through the native theme, and is kept across launches', async ({ app, page, sandbox }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    const group = page.getByRole('radiogroup', { name: 'Appearance' });
    await expect(group.getByRole('radio', { name: 'Match macOS' })).toHaveAttribute('aria-checked', 'true');

    await group.getByRole('radio', { name: 'Dark' }).click();
    await expect(group.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => page.evaluate(() => window.matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(0, 0, 0)');
    expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark');

    await group.getByRole('radio', { name: 'Light' }).click();
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(244, 244, 241)');
    await app.close();

    const again = await launch(sandbox);
    try {
        const relaunched = await mainWindow(again);
        await expect.poll(() => relaunched.evaluate(() => window.matchMedia('(prefers-color-scheme: dark)').matches)).toBe(false);
        expect(await again.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('light');
    } finally {
        await again.close();
    }
});

test('language switches the whole app, the menu included', async ({ app, page }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Français' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sorties' })).toBeVisible();
    await expect(page.getByTestId('toast')).toContainText('Langue : Français.');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('fr');
    const menu = await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((item) => item.label) ?? []);
    expect(menu).toContain('Fichier');
    expect(menu).toContain('Présentation');

    await page.getByRole('combobox', { name: 'Langue' }).click();
    await page.getByRole('option', { name: 'Comme macOS (English)' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await expect(page.getByTestId('toast')).toContainText('Language: English.');
});

test('the credits list the fonts and open licences through the app', async ({ app, page }) => {
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        (globalThis as unknown as { opened: string[] }).opened = opened;
        shell.openExternal = (url: string) => {
            opened.push(url);
            return Promise.resolve();
        };
        shell.openPath = (path: string) => {
            opened.push(path);
            return Promise.resolve('');
        };
    });
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('link', { name: 'Credits and licences ›' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Credits and licences' })).toBeVisible();
    await expect(page.getByText('Jost', { exact: true })).toBeVisible();
    await expect(page.getByText('Literata', { exact: true })).toBeVisible();
    await page.getByRole('listitem').filter({ hasText: 'SQLite' }).getByRole('button', { name: 'Licence' }).click();
    await page.getByRole('button', { name: 'Chromium licences' }).click();
    await expect
        .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
        .toEqual(['https://sqlite.org/copyright.html', expect.stringMatching(/LICENSES\.chromium\.html$/)]);
});
