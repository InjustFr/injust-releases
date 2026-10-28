import { expect, test } from './support/app';
import { call, toast } from './support/helpers';

test('Settings › Publishing saves each control at once and never empties the platforms (A5)', async ({ page }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    const section = page.getByRole('region', { name: 'Publishing' });
    await expect(section).toBeVisible();

    await section.getByRole('combobox', { name: 'Videos', exact: true }).click();
    await page.getByRole('option', { name: 'Every 3 days' }).click();
    await expect(toast(page, 'Publishing settings saved.')).toBeVisible();
    expect((await call(page, 'show-settings', {})).publishing.everyDays).toBe(3);

    await section.getByRole('checkbox', { name: 'TikTok' }).click();
    await expect.poll(async () => (await call(page, 'show-settings', {})).publishing.platforms).toEqual(['instagram', 'youtube_shorts']);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Publishing' }).getByRole('checkbox', { name: 'TikTok' })).toHaveAttribute(
        'aria-checked',
        'false',
    );

    const again = page.getByRole('region', { name: 'Publishing' });
    await again.getByRole('combobox', { name: 'Post first on' }).click();
    await expect(page.getByRole('option')).toHaveText(['Instagram Reels', 'YouTube Shorts']);
    await page.getByRole('option', { name: 'YouTube Shorts' }).click();
    await expect.poll(async () => (await call(page, 'show-settings', {})).publishing.platforms).toEqual(['youtube_shorts', 'instagram']);

    await again.getByRole('checkbox', { name: 'Instagram Reels' }).click();
    await expect.poll(async () => (await call(page, 'show-settings', {})).publishing.platforms).toEqual(['youtube_shorts']);
    await expect(again.getByRole('checkbox', { name: 'YouTube Shorts' })).toBeDisabled();

    await again.getByRole('combobox', { name: 'on release day' }).click();
    await page.getByRole('option', { name: 'No video' }).click();
    await expect.poll(async () => (await call(page, 'show-settings', {})).publishing.releaseDay).toBe(0);

    const { id } = await call(page, 'create-release', { title: 'Sick Of Me', type: 'single', releaseOn: '2026-11-20', tone: null });
    const song = await call(page, 'create-song', { title: 'Sick Of Me' });
    await call(page, 'add-track', { releaseId: id, songId: song.id });
    const view = await call(page, 'show-publishing', {});
    expect(view.posts.filter((entry) => entry.origin === 'week' && entry.day === '2026-11-20')).toHaveLength(0);
    await page.evaluate(() => {
        window.location.hash = '#/publishing';
    });
    await page
        .getByRole('button', { name: /^Show \d+ more/u })
        .click({ timeout: 2000 })
        .catch(() => undefined);
    for (const day of await page.locator('[data-release-day]').all()) {
        await expect(day.locator('[data-post-row]')).toHaveCount(0);
    }
});
