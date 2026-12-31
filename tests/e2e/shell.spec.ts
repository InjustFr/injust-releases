import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './support/app';
import { clickMenuItem } from './support/helpers';

test('the app starts on What’s next with its own data folder', async ({ page, sandbox }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'injust' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'What’s next' })).toHaveAttribute('aria-current', 'page');
    expect(page.url()).toBe('app://renderer/index.html#/next');
    expect(existsSync(join(sandbox.userData, 'injust-releases.sqlite'))).toBe(true);
    expect(existsSync(join(sandbox.home, 'Library'))).toBe(false);
});

test('in end-to-end mode the app is an accessory app, without a Dock icon', async ({ app }) => {
    test.skip(process.platform !== 'darwin', 'only macOS has a Dock and accessory apps');
    await app.firstWindow();
    expect(await app.evaluate(({ app: electronApp }) => electronApp.dock?.isVisible())).toBe(false);
});

test('the sidebar navigates between the sections', async ({ page }) => {
    for (const [link, heading] of [
        ['Releases', 'Releases'],
        ['Songs', 'Songs'],
        ['Publishing', 'Publishing'],
        ['Library', 'Library'],
        ['Settings', 'Settings'],
    ] as const) {
        await page.getByRole('link', { name: link, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
        await expect(page.getByRole('link', { name: link, exact: true })).toHaveAttribute('aria-current', 'page');
    }
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
});

test('the titlebar history buttons leave the window drag region and walk the history', async ({ page }) => {
    const back = page.getByRole('button', { name: 'Back', exact: true });
    const forward = page.getByRole('button', { name: 'Forward', exact: true });
    for (const button of [back, forward]) {
        expect(await button.evaluate((element) => getComputedStyle(element).getPropertyValue('app-region'))).toBe('no-drag');
    }
    await page.getByRole('link', { name: 'Releases', exact: true }).click();
    await page.getByRole('link', { name: 'Songs', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Songs' })).toBeVisible();
    await expect(forward).toBeDisabled();
    await back.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
    await expect(forward).toBeEnabled();
    await forward.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Songs' })).toBeVisible();
    await expect(forward).toBeDisabled();
    await page.keyboard.press('Meta+BracketLeft');
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
    await page.keyboard.press('Meta+BracketRight');
    await expect(page.getByRole('heading', { level: 1, name: 'Songs' })).toBeVisible();
});

test('no control of the shell sits in a window drag region', async ({ page }) => {
    for (const hash of ['#/next', '#/releases', '#/songs', '#/publishing', '#/publishing?tab=footage', '#/publishing?tab=stats']) {
        await page.evaluate((target) => {
            window.location.hash = target;
        }, hash);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const dragging = await page.evaluate(() =>
            [...document.querySelectorAll('button, a[href], input, [role="button"], [role="switch"], [tabindex="0"]')]
                .filter((element) => getComputedStyle(element).getPropertyValue('app-region') === 'drag')
                .map((element) => element.getAttribute('aria-label') ?? (element.textContent || element.tagName).trim()),
        );
        expect(dragging).toEqual([]);
    }
});

test('Skip to content focuses the main column, over it, without leaving the page', async ({ page }) => {
    await page.evaluate(() => {
        window.location.hash = '#/releases';
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    const link = await skip.boundingBox();
    const main = await page.locator('#main').boundingBox();
    expect(link !== null && main !== null && link.x >= main.x && link.y >= main.y).toBe(true);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('main');
    expect(page.url()).toBe('app://renderer/index.html#/releases');
    await expect(page.getByRole('heading', { level: 1, name: 'Releases' })).toBeVisible();
    await skip.focus();
    await skip.click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('main');
    expect(page.url()).toBe('app://renderer/index.html#/releases');
});

test('an unknown route shows the not-found page', async ({ page }) => {
    await page.evaluate(() => {
        window.location.hash = '#/nowhere';
    });
    await expect(page.getByRole('heading', { level: 1, name: 'This page doesn’t exist' })).toBeVisible();
    await page.getByRole('button', { name: 'Go to What’s next' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
});

test('the native menu navigates', async ({ app, page }) => {
    await app.evaluate(({ Menu }) => {
        const settings = Menu.getApplicationMenu()?.items[0]?.submenu?.items.find((item) => item.accelerator === 'CmdOrCtrl+,');
        settings?.click();
    });
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
});

test('View › Publishing is ⌘4 and View › Library is ⌘5', async ({ app, page }) => {
    await clickMenuItem(app, 'CmdOrCtrl+4');
    await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
    await clickMenuItem(app, 'CmdOrCtrl+5');
    await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
});

test('the window keeps a 720 × 560 minimum and switches to the rail without horizontal scroll', async ({ app, page }) => {
    const minimum = await app.evaluate(({ BrowserWindow }) => {
        const window = BrowserWindow.getAllWindows()[0];
        window?.setSize(400, 300);
        return window?.getMinimumSize();
    });
    expect(minimum).toEqual([720, 560]);
    await expect(page.getByRole('link', { name: 'injust' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible();
    for (const hash of [
        '#/next',
        '#/releases',
        '#/publishing',
        '#/publishing?tab=footage',
        '#/publishing?tab=stats',
        '#/settings',
        '#/credits',
    ]) {
        await page.evaluate((target) => {
            window.location.hash = target;
        }, hash);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
});

test('the page is isolated from Node and served with a strict policy', async ({ app, page }) => {
    expect(await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require)).toBe('undefined');
    expect(await page.evaluate(() => typeof (window as unknown as { process?: unknown }).process)).toBe('undefined');
    expect(await page.evaluate(() => Object.keys(window.injust).sort())).toEqual(['invoke', 'on', 'pathForFile']);
    const header = await app.evaluate(async ({ net }) =>
        (await net.fetch('app://renderer/index.html')).headers.get('content-security-policy'),
    );
    expect(header).toContain("script-src 'self'");
    expect(header).toContain("frame-ancestors 'none'");
    expect(await app.evaluate(async ({ net }) => (await net.fetch('app://renderer/../package.json')).status)).toBe(404);
    const refused = await page.evaluate(() =>
        window.injust.invoke('drop-database' as never, {} as never).then(
            () => 'ok',
            (error: unknown) => String(error),
        ),
    );
    expect(refused).toContain('Unknown channel');
    const smuggled = await page.evaluate(() => window.injust.invoke('show-session', { path: '/etc/passwd' } as never));
    expect(smuggled).toMatchObject({ ok: false, error: { type: 'validation' } });
});

test('no control of the release sheet sits in a window drag region', async ({ page }) => {
    const release = await page.evaluate(async () => {
        const created = await window.injust.invoke('create-release', {
            title: 'Untitled EP',
            type: 'ep',
            releaseOn: '2027-09-17',
            tone: null,
        });
        return created.ok ? created.data.id : '';
    });
    await page.evaluate((id) => {
        window.location.hash = `#/releases/${id}?tab=sheet`;
    }, release);
    await expect(page.getByRole('heading', { level: 2, name: 'DistroKid' })).toBeVisible();
    const dragging = await page.evaluate(() =>
        [...document.querySelectorAll('button, a[href], input, [role="button"], [tabindex="0"]')]
            .filter((element) => getComputedStyle(element).getPropertyValue('app-region') === 'drag')
            .map((element) => element.getAttribute('aria-label') ?? (element.textContent || element.tagName).trim()),
    );
    expect(dragging).toEqual([]);
});
