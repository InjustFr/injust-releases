import { expect, test } from '@playwright/test';
import { FakeTiktok } from '../support/FakeTiktok';
import { createSandbox, launch, mainWindow } from './support/app';

test('connects TikTok with the keyboard, shows the fetched videos, then disconnects', async () => {
    const fake = new FakeTiktok();
    fake.videos = [{ id: '1', video_description: 'Fetched video', create_time: 1_789_900_000, view_count: 12 }];
    const sandbox = createSandbox();
    const app = await launch(sandbox, { tiktokUrl: await fake.start() });
    try {
        await app.evaluate(({ safeStorage }) => {
            if (process.platform === 'linux') {
                safeStorage.setUsePlainTextEncryption(true);
            }
        });
        const page = await mainWindow(app);
        await page.getByRole('link', { name: 'Settings' }).click();
        const section = page.getByTestId('settings-stats-tiktok');
        const status = section.getByTestId('stats-tiktok-status');
        const connect = section.getByRole('button', { name: 'Connect' });
        await expect(connect).toHaveAttribute('aria-disabled', 'true');
        await page.setViewportSize({ width: 720, height: 560 });
        expect(await section.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
        await section.screenshot({ path: 'var/tiktok-720.png' });
        await section.getByLabel('Client key').fill('client-key');
        await section.getByLabel('Client secret').fill('client-secret');
        await page.keyboard.press('Enter');
        await expect(status).toContainText('Waiting for you to accept');
        await expect(section.getByRole('button', { name: 'Cancel' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(status).toContainText('Not connected');
        await expect(connect).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(status).toContainText('Waiting for you to accept');

        const opened = await app.evaluate(() => (globalThis as unknown as { openedUrls: string[] }).openedUrls);
        const consent = new URL(opened.at(-1) ?? '');
        const redirect = consent.searchParams.get('redirect_uri') ?? '';
        await fetch(`${redirect}?code=the-code&state=${consent.searchParams.get('state') ?? ''}`);
        await expect(status).toContainText('Last update');
        await expect(section.getByRole('button', { name: 'Disconnect' })).toBeFocused();

        await page.getByRole('link', { name: 'Publishing' }).click();
        await page.getByRole('tab', { name: /^Stats/ }).click();
        await expect(page.getByTestId('stats-connection')).toContainText('1 video');
        await page.getByRole('tab', { name: /Files/ }).click();
        await expect(page.getByText('TikTok, fetched, as of')).toBeVisible();

        await page.getByRole('link', { name: 'Settings' }).click();
        await section.getByRole('button', { name: 'Disconnect' }).press('Enter');
        await page.getByRole('alertdialog').getByRole('button', { name: 'Disconnect' }).press('Enter');
        await expect(status).toContainText('Not connected');
        await expect(connect).toBeFocused();
    } finally {
        await app.close();
        await fake.stop();
    }
});
