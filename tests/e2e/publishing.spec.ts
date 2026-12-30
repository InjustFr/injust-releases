import type { Locator, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { call, toast } from './support/helpers';
import { DEMO_NOW, openPage, seedDemo, type DemoIds } from './support/demo';

const row = (page: Page, key: string): Locator => page.locator(`[data-post-key="${key}"]`).first();
const line = (page: Page, key: string): Locator => row(page, key).locator('[data-post-row]');

async function post(page: Page, key: string) {
    const view = await call(page, 'show-publishing', {});
    return [...view.missed, ...view.posts].find((entry) => entry.key === key);
}

async function rhythm(page: Page, day: string): Promise<string> {
    const view = await call(page, 'show-publishing', {});
    const found = [...view.missed, ...view.posts].find((entry) => entry.origin === 'rhythm' && entry.day === day);
    if (found === undefined) {
        throw new Error(`No rhythm post on ${day}`);
    }
    return found.key;
}

async function journey(run: (page: Page, ids: DemoIds) => Promise<void>): Promise<void> {
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        try {
            await run(await mainWindow(app), ids);
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
}

test('What’s next lists today’s video, and ticking it marks it published with Undo (D3, V11)', async () => {
    test.setTimeout(90_000);
    await journey(async (page) => {
        await openPage(page, '#/next');
        await expect(page.getByRole('heading', { level: 2, name: 'Steps and videos' })).toBeVisible();
        await expect(page.locator('.page-header__lede')).toContainText('One video to post today.');
        const today = page.getByRole('group', { name: 'Performance' }).first();
        await expect(today).toBeVisible();
        await today.getByRole('checkbox', { name: 'Performance' }).click();
        await expect(toast(page, 'Marked Performance as published.')).toBeVisible();
        await expect(today.getByRole('checkbox', { name: 'Performance' })).toHaveAttribute('aria-checked', 'true');
        const key = await rhythm(page, '2027-07-01');
        expect((await post(page, key))?.status).toBe('done');
        await toast(page, 'Marked Performance as published.').getByRole('button', { name: 'Undo' }).click();
        await expect.poll(async () => (await post(page, key))?.status).toBe('todo');
    });
});

test('every generated post can be skipped, started, edited and moved, the videos behind it sliding along; Louis adds and deletes his own (V8–V10)', async () => {
    test.setTimeout(120_000);
    await journey(async (page) => {
        await openPage(page, '#/publishing');
        await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
        await expect(page.getByText(/missed in the last 14 days\./u)).toBeVisible();
        await expect(page.getByRole('button', { name: /^Show \d+ more, until Thu 26 Aug$/u })).toBeVisible();
        await expect(page.locator('.page-header__lede')).toContainText(
            'Darkest Memories is in rotation; Life’s So Fucked Up joins on Fri 9 Jul.',
        );

        const third = await rhythm(page, '2027-07-03');
        const fifth = await rhythm(page, '2027-07-05');
        const seventh = await rhythm(page, '2027-07-07');
        await line(page, third).focus();
        await page.keyboard.press('s');
        await expect.poll(async () => (await post(page, third))?.status).toBe('skipped');
        await expect(page.getByTestId('toast').filter({ hasText: /^Skipped /u })).toBeVisible();
        await line(page, third).focus();
        await page.keyboard.press('s');
        await expect.poll(async () => (await post(page, third))?.status).toBe('todo');

        await line(page, fifth).focus();
        await page.keyboard.press('p');
        await expect.poll(async () => (await post(page, fifth))?.status).toBe('in_progress');

        await line(page, seventh).focus();
        await page.keyboard.press('Enter');
        const editor = page.getByRole('dialog', { name: 'Edit post' });
        await expect(editor).toContainText('Wed 7 Jul 2027, from the plan.');
        await editor.getByRole('combobox', { name: 'Kind of video' }).click();
        await page.getByRole('option', { name: 'Setup and gear' }).click();
        await editor.getByRole('button', { name: 'Save' }).click();
        await expect(toast(page, 'Saved.')).toBeVisible();
        await expect.poll(async () => (await post(page, seventh))?.kind).toBe('gear_setup');

        await line(page, fifth).focus();
        await page.keyboard.press('m');
        const mover = page.getByRole('dialog', { name: /^Move / });
        await expect(mover).toContainText('The videos still to post move along to keep your rhythm.');
        await mover.getByRole('button', { name: 'Mon 5 Jul 2027' }).click();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await mover.getByRole('button', { name: 'Move post' }).click();
        const shifted = page.getByTestId('toast').filter({ hasText: /to Tue 6 Jul 2027\./u });
        await expect(shifted).toBeVisible();
        await expect(shifted).toContainText('other videos moved along.');
        await expect.poll(async () => (await post(page, fifth))?.day).toBe('2027-07-06');
        expect((await post(page, seventh))?.day).toBe('2027-07-05');
        await shifted.getByRole('button', { name: 'Undo' }).click();
        await expect.poll(async () => (await post(page, fifth))?.day).toBe('2027-07-05');
        expect((await post(page, seventh))?.day).toBe('2027-07-07');

        await page.keyboard.press('n');
        const adder = page.getByRole('dialog', { name: 'Add a post' });
        await adder.getByRole('textbox', { name: 'Title' }).fill('Thanks for 1000 saves');
        await adder.getByRole('button', { name: 'Add post' }).click();
        await expect(toast(page, 'Added Thanks for 1000 saves on Thu 1 Jul 2027.')).toBeVisible();
        const added = (await call(page, 'show-publishing', {})).posts.find((entry) => entry.title === 'Thanks for 1000 saves');
        expect(added?.origin).toBe('added');
        const key = added?.key ?? '';
        await row(page, key).getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Delete post…' }).click();
        const confirm = page.getByRole('alertdialog', { name: 'Delete this post?' });
        await expect(confirm).toContainText(
            'The post of Thu 1 Jul 2027 (Thanks for 1000 saves) is removed. Your files stay where they are.',
        );
        await confirm.getByRole('button', { name: 'Delete post' }).click();
        await expect.poll(async () => (await post(page, key)) === undefined).toBe(true);
        await toast(page, 'Deleted the post of Thu 1 Jul 2027.').getByRole('button', { name: 'Undo' }).click();
        await expect
            .poll(async () => (await call(page, 'show-publishing', {})).posts.some((entry) => entry.title === 'Thanks for 1000 saves'))
            .toBe(true);
    });
});

test('Louis stops a song from its page and from Publishing, promotes it again, and a posting step is its video (M3, M4, V5)', async () => {
    test.setTimeout(120_000);
    await journey(async (page, ids) => {
        await openPage(page, `#/songs/${ids.songs.dm}`);
        await expect(page.getByText('In rotation since Mon 7 Jun.')).toBeVisible();
        await page.locator('.song-promotion__fact').getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Stop promoting', exact: true }).click();
        await expect(toast(page, 'Darkest Memories is out of rotation.')).toBeVisible();
        await expect(page.getByText('Stopped on Thu 1 Jul.')).toBeVisible();
        await toast(page, 'Darkest Memories is out of rotation.').getByRole('button', { name: 'Undo' }).click();
        await expect(page.getByText('In rotation since Mon 7 Jun.')).toBeVisible();

        await openPage(page, '#/publishing');
        const rotation = page.locator('.rotation');
        await rotation.getByRole('listitem').filter({ hasText: 'Darkest Memories' }).getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Stop promoting', exact: true }).click();
        await expect(toast(page, 'Darkest Memories is out of rotation.')).toBeVisible();
        await rotation.getByRole('button', { name: 'Show' }).last().click();
        await rotation.getByRole('button', { name: 'Promote again' }).click();
        await expect(toast(page, 'Darkest Memories is in rotation from Thu 1 Jul 2027.')).toBeVisible();

        const single = await call(page, 'show-release', { id: ids.single });
        const cover = single.plan.steps.find((step) => step.templateKey === 'cover_reveal');
        const key = `s:${cover?.id ?? ''}`;
        await line(page, key).getByRole('checkbox').click();
        await expect(toast(page, 'Marked Cover reveal as published.')).toBeVisible();
        await expect
            .poll(
                async () => (await call(page, 'show-release', { id: ids.single })).plan.steps.find((step) => step.id === cover?.id)?.status,
            )
            .toBe('done');
        await line(page, key).getByRole('checkbox').click();
        await expect.poll(async () => (await post(page, key))?.status).toBe('todo');

        await row(page, key).getByRole('button', { name: 'More actions' }).click();
        await expect(page.getByRole('menuitem', { name: 'Move to another day…' })).toBeVisible();
        await expect(page.getByRole('menuitem', { name: 'Open in the plan' })).toBeVisible();
        await page.getByRole('menuitem', { name: 'Mark as shot' }).click();
        await expect.poll(async () => (await post(page, key))?.progress).toBe('shot');
        await expect(row(page, key).locator('[data-video-progress]')).toBeVisible();

        const coverDay = (await post(page, key))?.day;
        await row(page, key).getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('menuitem', { name: 'Swap with another video…' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Swap videos' }).click();
        await expect(page.getByRole('dialog')).toBeHidden();
        const swapped = page.getByTestId('toast').filter({ hasText: 'Swapped the videos of' });
        await expect(swapped).toBeVisible();
        await expect.poll(async () => (await post(page, key))?.day).not.toBe(coverDay);
        expect((await post(page, key))?.progress).toBe('shot');
        await swapped.getByRole('button', { name: 'Undo' }).click();
        await expect.poll(async () => (await post(page, key))?.day).toBe(coverDay);
    });
});

test('rescheduling the single moves its release week and its posting steps, and the rhythm follows Settings (V3, V4, A5)', async () => {
    test.setTimeout(120_000);
    await journey(async (page, ids) => {
        const before = await call(page, 'show-publishing', {});
        expect(before.releaseDays.map((entry) => entry.day)).toContain('2027-07-30');
        await call(page, 'reschedule-release', { id: ids.single, releaseOn: '2027-08-06', shiftSingles: false });
        const after = await call(page, 'show-publishing', {});
        expect(after.releaseDays.map((entry) => entry.day)).toContain('2027-08-06');
        expect(after.posts.filter((entry) => entry.origin === 'week' && entry.day === '2027-08-06')).toHaveLength(3);
        const cover = after.posts.find(
            (entry) => entry.origin === 'step' && entry.kind === 'cover_reveal' && entry.release?.id === ids.single,
        );
        expect(cover?.day).toBe('2027-07-16');

        await openPage(page, '#/settings');
        const section = page.getByRole('region', { name: 'Publishing' });
        await section.getByRole('combobox', { name: 'Videos', exact: true }).click();
        await page.getByRole('option', { name: 'Every 3 days' }).click();
        await expect(toast(page, 'Publishing settings saved.')).toBeVisible();
        const rhythm = (await call(page, 'show-publishing', {})).posts
            .filter((entry) => entry.origin === 'rhythm')
            .map((entry) => entry.day);
        expect(rhythm.slice(0, 3)).not.toEqual(
            before.posts
                .filter((entry) => entry.origin === 'rhythm')
                .map((entry) => entry.day)
                .slice(0, 3),
        );
    });
});

test('a posting step past its deadline stays on Publishing, in red with its days late, until it is ticked (V10)', async () => {
    test.setTimeout(90_000);
    await journey(async (page, ids) => {
        await call(page, 'reschedule-release', { id: ids.single, releaseOn: '2027-07-02', shiftSingles: false });
        const single = await call(page, 'show-release', { id: ids.single });
        const cover = single.plan.steps.find((step) => step.templateKey === 'cover_reveal');
        const key = `s:${cover?.id ?? ''}`;
        await openPage(page, '#/publishing');
        await expect(row(page, key).locator('.post-row__relative--late')).toHaveText('20 days late');
        await expect(row(page, key).locator('.status-check--late')).toBeVisible();
        await line(page, key).getByRole('checkbox').click();
        await expect(toast(page, 'Marked Cover reveal as published.')).toBeVisible();
        await expect(row(page, key)).toHaveCount(0);
    });
});

test('each series has its own next shoot, marked shot with its series only (V14)', async () => {
    test.setTimeout(90_000);
    await journey(async (page) => {
        await call(page, 'create-series', {
            name: '1 Hour / 1 Song',
            premise: null,
            rules: null,
            videos: [{ day: 1, kind: null }],
            videosPerShoot: 1,
            everyDays: 7,
            firstOn: '2027-07-06',
            state: 'active',
        });
        await openPage(page, '#/publishing');
        const hour = page.locator('[data-next-shoot][aria-label="1 Hour / 1 Song"]');
        await expect(hour).toContainText('The next video to shoot.');
        await expect(page.locator('[data-next-shoot][aria-label="Performance"]')).toContainText('The next 20 videos to shoot.');
        await hour.getByRole('button', { name: 'Mark as shot…' }).click();
        const dialog = page.getByRole('dialog', { name: 'Mark the shoot: 1 Hour / 1 Song' });
        await expect(dialog).toContainText('1 video ticked.');
        await dialog.getByRole('button', { name: 'Mark 1 as shot' }).click();
        await expect(toast(page, 'Marked 1 video as shot.')).toBeVisible();
        await openPage(page, '#/publishing?tab=footage');
        await expect(page.locator('[data-batch-shoot]')).toContainText(', 1 Hour / 1 Song');
    });
});

test('the next shoot is marked shot on its day in one go, then videos are cut from the To cut list, each with Undo (V14)', async () => {
    test.setTimeout(90_000);
    await journey(async (page) => {
        await openPage(page, '#/publishing');
        const shoot = page.locator('[data-next-shoot][aria-label="Performance"]');
        const next = async () =>
            (await call(page, 'show-publishing', {})).nextShoots.find((entry) => entry.series?.name === 'Performance')?.keys ?? [];
        await expect(shoot).toContainText(/The next \d+ videos to shoot\. The first one goes out Thu 1 Jul\./u);
        const keys = await next();
        expect(keys.length).toBeGreaterThan(1);
        const n = String(keys.length);
        const shot = `Marked ${n} videos as shot.`;
        const dialog = page.getByRole('dialog', { name: 'Mark the shoot: Performance' });
        await shoot.getByRole('button', { name: 'Mark as shot…' }).click();
        await expect(dialog).toContainText(`${n} videos ticked. Already posted: 0. To cut: ${n}.`);
        await dialog.getByRole('button', { name: `Mark ${n} as shot` }).click();
        await toast(page, shot).getByRole('button', { name: 'Undo' }).click();
        await expect.poll(next).toEqual(keys);

        await shoot.getByRole('button', { name: 'Mark as shot…' }).click();
        await dialog.getByRole('button', { name: `Mark ${n} as shot` }).click();
        await expect(toast(page, shot)).toBeVisible();
        const first = await rhythm(page, '2027-07-01');
        await expect(row(page, first).locator('[data-video-progress]')).toHaveText('Shot, to cut.');
        const toCut = page.locator('[data-to-cut]');
        await expect(toCut).toContainText(`${n} videos shot, not cut yet.`);
        const checks = toCut.getByRole('checkbox');
        await checks.nth(0).click();
        await checks.nth(2).click({ modifiers: ['Shift'] });
        await toCut.getByRole('button', { name: 'Mark 3 as cut' }).click();
        await expect(row(page, first).locator('[data-video-progress]')).toHaveText('Cut, ready to post.');
        await toast(page, 'Marked 3 videos as cut.').getByRole('button', { name: 'Undo' }).click();
        await expect.poll(async () => (await post(page, first))?.progress).toBe('shot');
    });
});
