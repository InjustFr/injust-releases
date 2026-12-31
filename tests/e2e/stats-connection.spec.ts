import { expect, test } from '@playwright/test';
import { FakeInstagram } from '../support/FakeInstagram';
import { createSandbox, launch, mainWindow } from './support/app';

test('connects Instagram with the keyboard and shows the fetched reels in Stats', async () => {
    const fake = new FakeInstagram();
    fake.reels = [{ id: 'a', caption: 'Fetched reel', timestamp: '2026-09-20T10:00:00+0000', figures: { views: 12 } }];
    const sandbox = createSandbox();
    const app = await launch(sandbox, { instagramUrl: await fake.start() });
    try {
        await app.evaluate(({ safeStorage }) => {
            if (process.platform === 'linux') {
                safeStorage.setUsePlainTextEncryption(true);
            }
        });
        const page = await mainWindow(app);
        await page.getByRole('link', { name: 'Settings' }).click();
        const section = page.getByTestId('settings-stats');
        await section.getByLabel('Access token').fill('good-token');
        await page.keyboard.press('Enter');
        await expect(section.getByTestId('stats-connection-status')).toContainText('Last update');
        await expect(section.getByLabel('Access token')).toHaveCount(0);

        await page.getByRole('link', { name: 'Publishing' }).click();
        await page.getByRole('tab', { name: /^Stats/ }).click();
        await expect(page.getByTestId('stats-connection')).toContainText('1 reel');
        await page.getByRole('button', { name: 'Update now' }).click();
        await page.getByRole('tab', { name: /Files/ }).click();
        await expect(page.getByText('Instagram, fetched, as of')).toBeVisible();
    } finally {
        await app.close();
        await fake.stop();
    }
});

test('says no update is under way after a failed first refresh, and focuses the new token field', async () => {
    const fake = new FakeInstagram();
    fake.faults.set('/me/media', { status: 500 });
    const sandbox = createSandbox();
    const app = await launch(sandbox, { instagramUrl: await fake.start() });
    try {
        await app.evaluate(({ safeStorage }) => {
            if (process.platform === 'linux') {
                safeStorage.setUsePlainTextEncryption(true);
            }
        });
        const page = await mainWindow(app);
        await page.getByRole('link', { name: 'Settings' }).click();
        const section = page.getByTestId('settings-stats');
        await section.getByLabel('Access token').fill('good-token');
        await page.keyboard.press('Enter');
        await expect(section.getByTestId('stats-connection-status')).toContainText('Connected. No update yet.');
        await section.getByRole('button', { name: 'Update token' }).press('Enter');
        await expect(section.getByLabel('Access token')).toBeFocused();
    } finally {
        await app.close();
        await fake.stop();
    }
});
