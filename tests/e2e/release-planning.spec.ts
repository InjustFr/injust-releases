import type { Page } from '@playwright/test';
import { expect, test } from './support/app';
import { call, toast } from './support/helpers';

async function open(page: Page, id: string, title: string): Promise<void> {
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${id}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

async function changeDate(page: Page, current: string, keys: readonly string[], options: { moveSingles?: boolean } = {}): Promise<void> {
    await page.locator('#strip-actions').getByRole('button', { name: 'Change release date' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change release date' });
    if (options.moveSingles === false) {
        await dialog.getByRole('switch', { name: 'Move the singles too' }).click();
    }
    await dialog.getByRole('button', { name: current }).click();
    for (const key of keys) {
        await page.keyboard.press(key);
    }
    await page.keyboard.press('Enter');
    await dialog.getByRole('button', { name: 'Change release date' }).click();
}

test('the singles move with their EP, and a single cannot come out after it (K8)', async ({ page }) => {
    const ep = (await call(page, 'create-release', { title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17', tone: null })).id;
    const song = (await call(page, 'create-song', { title: 'Life’s So Fucked Up' })).id;
    await call(page, 'add-track', { releaseId: ep, songId: song });
    const single = (await call(page, 'promote-track-to-single', { releaseId: ep, songId: song, releaseOn: null })).id;
    expect((await call(page, 'show-release', { id: single })).releaseOn).toBe('2027-07-30');
    await open(page, ep, 'Untitled EP');

    await changeDate(page, 'Fri 17 Sep 2027', ['ArrowDown']);
    await expect(toast(page, 'Release date moved to Fri 24 Sep 2027.')).toBeVisible();
    expect((await call(page, 'show-release', { id: single })).releaseOn).toBe('2027-08-06');

    await changeDate(page, 'Fri 24 Sep 2027', ['PageUp', 'PageUp', ...Array.from({ length: 6 }, () => 'ArrowRight')], {
        moveSingles: false,
    });
    const dialog = page.getByRole('dialog', { name: 'Change release date' });
    await expect(dialog.getByText('“Life’s So Fucked Up” must come out before “Untitled EP” (Fri 30 Jul 2027).')).toBeVisible();
    await expect(dialog).not.toContainText('2027-07-30');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect((await call(page, 'show-release', { id: ep })).releaseOn).toBe('2027-09-24');
});

test('a release on a Thursday is warned, and the one-click fix moves it to the Friday before (W1)', async ({ page }) => {
    const id = (await call(page, 'create-release', { title: 'Thursday', type: 'single', releaseOn: '2027-09-16', tone: null })).id;
    await open(page, id, 'Thursday');
    await expect(page.getByText('Releases usually come out on a Friday; this one is on a Thursday.')).toBeVisible();
    await page.getByRole('button', { name: 'Use Fri 10 Sep 2027' }).click();
    await expect(toast(page, 'Release date moved to Fri 10 Sep 2027.')).toBeVisible();
    await expect(page.getByText('Releases usually come out on a Friday')).toBeHidden();
});

test('a back-catalogue single is celebrated with an empty plan, then attached to its EP (R8, P1, K11)', async ({ page }) => {
    const ep = (await call(page, 'create-release', { title: 'I’m not okay', type: 'ep', releaseOn: '2027-09-17', tone: null })).id;
    const song = (await call(page, 'create-song', { title: 'Sick Of Me' })).id;
    await call(page, 'add-track', { releaseId: ep, songId: song });
    const single = (await call(page, 'create-release', { title: 'Sick Of Me', type: 'single', releaseOn: '2023-05-12', tone: null })).id;
    await call(page, 'add-track', { releaseId: single, songId: song });
    const created = await call(page, 'show-release', { id: single });
    expect([created.out, created.celebratedAt !== null, created.plan.steps.length]).toEqual([true, true, 0]);

    await open(page, single, 'Sick Of Me');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Attach to an EP or album…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Attach Sick Of Me to an EP or album' });
    await dialog.getByRole('combobox').fill('not okay');
    await page.getByRole('option', { name: /I’m not okay/ }).click();
    await dialog.getByRole('button', { name: 'Attach' }).click();
    await expect(toast(page, 'Attached Sick Of Me to I’m not okay.')).toBeVisible();
    expect((await call(page, 'show-release', { id: single })).parent?.id).toBe(ep);
});

test('the message after moving or saving a step names it as the plan does', async ({ page }) => {
    const id = (await call(page, 'create-release', { title: 'Named', type: 'ep', releaseOn: '2027-09-17', tone: null })).id;
    await open(page, id, 'Named');

    async function save(current: string, next: string): Promise<void> {
        await page.locator('[data-plan-row]').getByRole('button', { name: current, exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Edit step' });
        await dialog.getByRole('textbox', { name: 'Title' }).fill(next);
        await dialog.getByRole('button', { name: 'Save step' }).click();
        await expect(dialog).toBeHidden();
    }

    async function move(current: string, menu: string, submit: string): Promise<void> {
        await page.locator('[data-plan-row]').getByRole('button', { name: current, exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: menu }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('button', { name: /\d{4}/ }).click();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await dialog.getByRole('button', { name: submit }).click();
        await expect(dialog).toBeHidden();
    }

    await save('Visual brief written', '');
    await expect(toast(page, 'Saved Visual brief written.')).toBeVisible();
    await move('Visual brief written', 'Move to another day…', 'Move step');
    await expect(toast(page, 'Moved Visual brief written to ')).toBeVisible();

    await save('Photo shoot done', '  Sleeve   reveal ');
    await expect(toast(page, 'Saved Sleeve reveal.')).toBeVisible();
    await move('Sleeve reveal', 'Move to another day…', 'Move step');
    await expect(toast(page, 'Moved Sleeve reveal to ')).toBeVisible();
    await save('Sleeve reveal', '');
    await expect(toast(page, 'Saved Photo shoot done.')).toBeVisible();

    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Français' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${id}?tab=plan`);
    const sent = 'Envoyé sur DistroKid';
    await page.locator('[data-plan-row]').getByRole('button', { name: sent, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('button[type="submit"]').click();
    await expect(toast(page, `${sent} enregistrée.`)).toBeVisible();
    await page.locator('[data-plan-row]').getByRole('button', { name: sent, exact: true }).click();
    await dialog.getByRole('button', { name: 'Déplacer à un autre jour…' }).click();
    await dialog.getByRole('button', { name: /\d{4}/ }).click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await dialog.locator('button[type="submit"]').click();
    await expect(toast(page, `${sent} déplacée au `)).toBeVisible();
});
