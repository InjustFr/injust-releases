import type { Locator } from '@playwright/test';
import { expect, launch, mainWindow, test } from './support/app';
import { call } from './support/helpers';

const motionOf = (dialog: Locator): Promise<{ name: string; duration: string; moving: number }> =>
    dialog.evaluate((element) => {
        const style = getComputedStyle(element);
        const moving = element
            .getAnimations({ subtree: true })
            .filter((animation) => Number(animation.effect?.getComputedTiming().duration ?? 0) > 1).length;
        return { name: style.animationName, duration: style.animationDuration, moving };
    });

test('release day is announced once on What’s next, and Continue records it (R8)', async ({ app, page, sandbox }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const { id } = await call(page, 'create-release', { title: 'Out Today EP', type: 'ep', releaseOn: '2026-10-08', tone: null });
    for (const title of ['Break Me', 'She Needs Help']) {
        const song = await call(page, 'create-song', { title });
        await call(page, 'add-track', { releaseId: id, songId: song.id });
    }
    await page.reload();

    const dialog = page.getByRole('dialog', { name: 'Out Today EP is out.' });
    await expect(dialog).toBeVisible();
    expect(await motionOf(dialog)).toMatchObject({ name: 'modal-in', duration: '0.16s' });
    await expect(dialog).toContainText('2 songs. Out today, Thursday 8 October 2026.');
    await expect(dialog.getByRole('figure', { name: /Out Today EP/ })).toBeVisible();
    await expect(dialog).toContainText(/Next on the plan: .+, \w+day \d+ \w+ 20\d\d\./);
    await expect(dialog.getByRole('button', { name: 'Continue' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog).toBeHidden();
    expect((await call(page, 'show-release', { id })).celebratedAt).not.toBeNull();
    expect((await call(page, 'show-next', {})).celebration).toBeNull();

    await app.close();
    const again = await launch(sandbox);
    try {
        const relaunched = await mainWindow(again);
        await expect(relaunched.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
        await expect(relaunched.getByRole('dialog')).toBeHidden();
    } finally {
        await again.close();
    }
});

test('the release-day dialog is static under reduced motion, and Esc acknowledges it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { id } = await call(page, 'create-release', { title: 'Sick Of Me', type: 'single', releaseOn: '2026-10-08', tone: null });
    await page.reload();
    const dialog = page.getByRole('dialog', { name: 'Sick Of Me is out.' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Out today, Thursday 8 October 2026.');
    expect(await motionOf(dialog)).toEqual({ name: 'modal-in', duration: '1e-05s', moving: 0 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(async () => (await call(page, 'show-release', { id })).celebratedAt).not.toBeNull();
});
