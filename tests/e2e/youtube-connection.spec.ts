import { expect, test } from '@playwright/test';
import { FakeGoogle } from '../support/FakeGoogle';
import { createSandbox, launch, mainWindow } from './support/app';

test('connects YouTube with the keyboard, shows the fetched Shorts, then disconnects', async () => {
    const fake = new FakeGoogle();
    fake.videos = [{ id: 'a', title: 'Fetched Short', publishedAt: '2026-09-20T10:00:00Z', figures: { views: 12, likes: 3 } }];
    const sandbox = createSandbox();
    const app = await launch(sandbox, { googleUrl: await fake.start() });
    try {
        await app.evaluate(({ safeStorage }) => {
            if (process.platform === 'linux') {
                safeStorage.setUsePlainTextEncryption(true);
            }
        });
        const page = await mainWindow(app);
        await page.getByRole('link', { name: 'Settings' }).click();
        const section = page.getByTestId('settings-stats-youtube');
        const status = section.getByTestId('stats-youtube-status');
        const connect = section.getByRole('button', { name: 'Connect' });
        await expect(connect).toHaveAttribute('aria-disabled', 'true');
        await section.getByLabel('Client ID').fill('client-id');
        await section.getByLabel('Client secret').fill('client-secret');
        await page.keyboard.press('Enter');
        await expect(status).toContainText('Waiting for you to accept');
        await expect(section.getByRole('button', { name: 'Cancel' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(status).toContainText('Not connected');
        await expect(connect).toBeFocused();
        await expect(section.getByLabel('Client ID')).toHaveValue('client-id');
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
        await expect(page.getByTestId('stats-connection')).toContainText('1 Short');
        await page.getByRole('button', { name: 'Update now' }).click();
        await page.getByRole('tab', { name: /Files/ }).click();
        await expect(page.getByText('YouTube Shorts, fetched, as of')).toBeVisible();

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
