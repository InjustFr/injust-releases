import { expect, launch, mainWindow, test } from './support/app';
import { call } from './support/helpers';

test('release day is announced once on What’s next, and Continue records it (R8)', async ({ app, page, sandbox }) => {
    const { id } = await call(page, 'create-release', { title: 'Out Today EP', type: 'ep', releaseOn: '2026-10-08', tone: null });
    for (const title of ['Break Me', 'She Needs Help']) {
        const song = await call(page, 'create-song', { title });
        await call(page, 'add-track', { releaseId: id, songId: song.id });
    }
    await page.reload();

    const dialog = page.getByRole('dialog', { name: 'Out Today EP is out.' });
    await expect(dialog).toBeVisible();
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
    await expect
        .poll(() =>
            dialog.evaluate(
                (element) => element.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length,
            ),
        )
        .toBe(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(async () => (await call(page, 'show-release', { id })).celebratedAt).not.toBeNull();
});
