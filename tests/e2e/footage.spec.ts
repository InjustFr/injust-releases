import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { createSandbox, expect, launch, mainWindow, test } from './support/app';
import { answerDialogs, call, toast } from './support/helpers';
import { openPage } from './support/demo';
import { CLIP_NAMES, FOOTAGE_NOW, seedFootage, writeShootFolder } from './support/footage';

const clipRow = (page: Page, name: string): Locator => page.locator('[data-clip-row]').filter({ hasText: name });

async function clipOf(page: Page, name: string) {
    return (await call(page, 'show-footage', {})).clips.find((clip) => clip.link.name === name);
}

function folderState(folder: string): string[] {
    return readdirSync(folder)
        .sort()
        .map((name) => {
            const stat = statSync(join(folder, name));
            return `${name}:${String(stat.size)}:${String(stat.mtimeMs)}`;
        });
}

test('Louis imports a shoot’s clips, corrects the guesses, picks one for a post, sees it used when he ticks, and never picks a used clip (J1–J12)', async () => {
    test.setTimeout(180_000);
    const sandbox = createSandbox();
    try {
        const world = await seedFootage(sandbox);
        const before = folderState(world.folder);
        const app = await launch(sandbox, { now: FOOTAGE_NOW });
        try {
            const page = await mainWindow(app);
            await answerDialogs(app, [world.folder]);
            const performance = (await call(page, 'show-series', {})).series.find((entry) => entry.feedsRhythm);
            await call(page, 'edit-series', {
                seriesId: performance?.id ?? '',
                name: performance?.name ?? '',
                premise: null,
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 1,
            });

            await openPage(page, '#/publishing?tab=footage');
            await expect(page.getByRole('tab', { name: /Footage/u })).toHaveAttribute('data-state', 'active');
            await expect(page.getByText('No video linked yet.', { exact: false })).toBeVisible();

            const shoot = page.locator('[data-shoot="video_shoot"]').filter({ hasText: 'Untitled EP' });
            await expect(shoot).toContainText('No clips yet.');
            await shoot.getByRole('button', { name: 'Import clips…' }).click();
            const dialog = page.getByRole('dialog', { name: /^Import clips: Video shoot/u });
            await expect(dialog).toBeVisible();
            await expect(dialog).toContainText('5 videos. Their names suggest a song and a kind');
            await expect(dialog.getByRole('combobox', { name: 'Song of snh_gtr_take1.mov' })).toHaveText('She Needs Help');
            await expect(dialog.getByRole('combobox', { name: 'Kind of snh_gtr_take1.mov' })).toHaveText('Guitar playthrough');
            await expect(dialog.getByRole('combobox', { name: 'Kind of snh_gtr_take2.mov' })).toHaveText('Guitar playthrough');
            await expect(dialog.getByRole('combobox', { name: 'Kind of snh perf chorus.mov' })).toHaveText('Performance');
            await expect(dialog.getByRole('combobox', { name: 'Song of broll_rain.mov' })).toHaveText('No song');
            await expect(dialog.getByRole('combobox', { name: 'Kind of broll_rain.mov' })).toHaveText('Mood clip');
            await expect(dialog.getByRole('combobox', { name: 'Kind of IMG_4411.MOV' })).toHaveText('Not sorted');
            await expect(dialog.getByText('1:12, horizontal')).toBeVisible();

            await dialog.getByRole('button', { name: 'Import 5 clips' }).click();
            await expect(dialog).toContainText('Imported 5 clips. Nothing in your folders was changed.');
            await dialog.getByRole('button', { name: 'Undo import' }).click();
            await expect(dialog).toBeHidden();
            await expect.poll(async () => (await call(page, 'show-footage', {})).clips.length).toBe(0);

            await shoot.getByRole('button', { name: 'Import clips…' }).click();
            await expect(dialog.getByRole('combobox', { name: 'Kind of snh_gtr_take1.mov' })).toHaveText('Guitar playthrough');
            const ticked = dialog.locator('[data-import-bulk]');
            await expect(ticked).toContainText('For the 5 ticked videos:');
            await expect(ticked.getByRole('combobox', { name: 'Song of the ticked videos' })).toHaveText('Each its own');
            await dialog.getByRole('combobox', { name: 'Song of broll_rain.mov' }).click();
            await page.getByRole('option', { name: 'She Needs Help' }).click();
            await expect(dialog.getByRole('combobox', { name: 'Song of broll_rain.mov' })).toHaveText('She Needs Help');

            await dialog.getByRole('button', { name: 'Import 5 clips' }).click();
            await expect(dialog).toContainText('Imported 5 clips.');
            await dialog.getByRole('button', { name: 'Done' }).click();

            await expect(shoot).toContainText('5 clips, 4 ready.');
            const size = await app.evaluate(({ BrowserWindow }) => {
                const window = BrowserWindow.getAllWindows()[0];
                const before = window?.getSize() ?? [0, 0];
                window?.setSize(1300, 560);
                return before;
            });
            await page.locator('.sidebar__foot').hover();
            await page.mouse.wheel(0, 2000);
            await expect
                .poll(() =>
                    page.evaluate(
                        () => document.documentElement.scrollHeight <= window.innerHeight && document.documentElement.scrollTop === 0,
                    ),
                )
                .toBe(true);
            await app.evaluate(({ BrowserWindow }, [width, height]) => {
                BrowserWindow.getAllWindows()[0]?.setSize(width ?? 0, height ?? 0);
            }, size);
            await expect(page.getByRole('tab', { name: /Footage/u })).toContainText('1 not sorted');
            expect((await clipOf(page, 'broll_rain.mov'))?.song?.title).toBe('She Needs Help');
            await expect(clipRow(page, 'snh_gtr_take1.mov')).toContainText('0:13, vertical');
            await expect(page.getByText('Ready: 2 guitar playthroughs, 1 mood clip and 1 performance.')).toBeVisible();

            await clipRow(page, 'IMG_4411.MOV').getByRole('checkbox', { name: 'Select IMG_4411.MOV' }).click();
            await clipRow(page, 'broll_rain.mov').getByRole('checkbox', { name: 'Select broll_rain.mov' }).click();
            const bar = page.locator('[data-clip-bar]');
            await expect(bar).toContainText('2 clips selected.');
            await bar.getByRole('button', { name: 'Tag…' }).click();
            const tagging = page.getByRole('dialog', { name: 'Tag 2 clips' });
            await expect(tagging.getByRole('combobox', { name: 'Kind of video' })).toHaveText('Keep each clip’s kind');
            await tagging.getByRole('combobox', { name: 'Kind of video' }).click();
            await page.getByRole('option', { name: 'Mood clip' }).click();
            await tagging.getByRole('button', { name: 'Save' }).click();
            await toast(page, 'Tagged 2 clips.').getByRole('button', { name: 'Undo' }).click();
            await expect.poll(async () => (await clipOf(page, 'IMG_4411.MOV'))?.kind).toBeNull();
            expect((await clipOf(page, 'broll_rain.mov'))?.kind).toBe('mood_broll');
            await bar.getByRole('button', { name: 'Select none' }).click();
            await expect(bar).toBeHidden();

            for (const songId of [world.ids.songs.nge, world.ids.songs.s4, world.ids.songs.s5]) {
                await call(page, 'stop-promotion', { songId, on: '2027-08-20' });
            }
            const publishing = await call(page, 'show-publishing', {});
            const next = [...publishing.late, ...publishing.posts].find(
                (post) => post.song?.title === 'She Needs Help' && post.origin === 'rhythm' && post.clipNote === 'pick',
            );
            const left = next?.stockLeft ?? 0;
            expect(left).toBeGreaterThan(0);
            const key = next?.key ?? '';
            await openPage(page, `#/publishing#post-${encodeURIComponent(key)}`);
            await page.reload();
            await expect(page.getByRole('tab', { name: 'Plan' })).toHaveAttribute('data-state', 'active');
            const row = page.locator(`[data-post-key="${key}"]`).first();
            await expect(row.locator('[data-clip-line]')).toHaveText(
                new RegExp(`${String(left)} clips? of She Needs Help ready\\.\\s*Pick…`, 'u'),
            );
            await row.locator('[data-clip-line]').getByRole('button', { name: 'Pick…' }).click();
            const picker = page.getByRole('dialog', { name: /^Pick clips: Video, She Needs Help/u });
            await expect(picker).toBeVisible();
            await picker.getByRole('checkbox', { name: 'snh_gtr_take1.mov' }).click();
            await picker.getByRole('button', { name: 'Pick 1 clip' }).click();
            await expect(toast(page, 'Picked 1 clip for this post.')).toBeVisible();
            await expect(row.locator('[data-clip-line]')).toHaveText('Clip: snh_gtr_take1.mov.');

            await row.locator('[data-post-row]').getByRole('checkbox').first().click();
            await expect(toast(page, 'Marked Video as published.')).toBeVisible();
            const day = next?.day ?? '';
            await expect.poll(async () => (await clipOf(page, 'snh_gtr_take1.mov'))?.usedOn).toBe(day);
            await openPage(page, '#/publishing?tab=footage');
            await expect(clipRow(page, 'snh_gtr_take1.mov')).toContainText(/Used \w{3} \d+ \w{3}/u);

            await openPage(page, `#/publishing#post-${encodeURIComponent(key)}`);
            await row.locator('[data-post-row]').getByRole('checkbox').first().click();
            await expect(toast(page, 'Reopened Video.')).toBeVisible();
            await openPage(page, '#/publishing?tab=footage');
            await expect(clipRow(page, 'snh_gtr_take1.mov')).toContainText(/For \w{3} \d+ \w{3}’s post/u);

            await clipRow(page, 'snh_gtr_take2.mov').getByRole('button', { name: 'More actions' }).click();
            await page.getByRole('menuitem', { name: 'Mark as used…' }).click();
            const used = page.getByRole('dialog', { name: 'Mark snh_gtr_take2.mov as used' });
            await used.getByRole('button', { name: 'Mark as used' }).click();
            await expect(toast(page, 'Marked snh_gtr_take2.mov as used.')).toBeVisible();
            await expect(clipRow(page, 'snh_gtr_take2.mov')).toContainText('Used Fri 20 Aug');

            await clipRow(page, 'snh_gtr_take2.mov').focus();
            await page.keyboard.press('p');
            const pickPost = page.getByRole('dialog', { name: 'Pick snh_gtr_take2.mov for a post' });
            await expect(pickPost).toBeVisible();
            await pickPost.getByRole('button', { name: 'Pick', exact: true }).click();
            await expect(pickPost).toContainText('This clip went out on Fri 20 Aug 2027. Mark it unused first to post it again.');
            await page.keyboard.press('Escape');

            const chorus = await clipOf(page, 'snh perf chorus.mov');
            const added = await call(page, 'add-post', {
                day: '2027-08-23',
                songId: world.ids.songs.snh,
                kind: 'performance',
                title: 'Chorus cut',
                notes: null,
            });
            const addedKey = added.posts.find((post) => post.title === 'Chorus cut')?.key ?? '';
            await call(page, 'set-post-clips', { postKey: addedKey, linkIds: [chorus?.link.id ?? ''] });
            await openPage(page, `#/publishing#post-${encodeURIComponent(addedKey)}`);
            await page.reload();
            const addedRow = page.locator(`[data-post-key="${addedKey}"]`).first();
            await expect(addedRow.locator('[data-clip-line]')).toHaveText('Clip: snh perf chorus.mov.');
            await addedRow.getByRole('button', { name: 'More actions' }).click();
            await page.getByRole('menuitem', { name: 'Delete post…' }).click();
            const confirm = page.getByRole('alertdialog', { name: 'Delete this post?' });
            await expect(confirm).toContainText('Its 1 picked clip goes back to the library.');
            await confirm.getByRole('button', { name: 'Delete post' }).click();
            await expect.poll(async () => (await clipOf(page, 'snh perf chorus.mov'))?.pickedFor).toBeNull();
            await toast(page, 'Deleted the post of Mon 23 Aug 2027.').getByRole('button', { name: 'Undo' }).click();
            await expect.poll(async () => (await clipOf(page, 'snh perf chorus.mov'))?.state).toBe('picked');

            expect(await page.locator('video').count()).toBe(0);
            expect(folderState(world.folder)).toEqual(before);
            expect(readdirSync(world.folder).sort()).toEqual([...CLIP_NAMES].sort());
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});

test('the song page counts its clips and imports more from its Footage fact', async ({ app, page, sandbox }) => {
    const song = await call(page, 'create-song', { title: 'She Needs Help' });
    const folder = join(sandbox.root, 'clips');
    const shoot = writeShootFolder({ ...sandbox, root: folder });
    await answerDialogs(app, [shoot]);
    await openPage(page, `#/songs/${song.id}`);
    await expect(page.getByText('Footage', { exact: true })).toBeVisible();
    await expect(page.getByText('No clips yet.')).toBeVisible();
    await page.locator('.song-footage').getByRole('button', { name: 'Import clips…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import clips: She Needs Help' });
    await expect(dialog.getByRole('combobox', { name: 'Song of IMG_4411.MOV' })).toHaveText('She Needs Help');
    await expect(dialog.getByRole('checkbox', { name: 'Link the folder too' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Import 5 clips' }).click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.song-footage')).toContainText('5 clips, 4 ready.');
    await page.locator('.song-footage').getByRole('button', { name: 'Open Footage' }).click();
    await expect(page.getByRole('tab', { name: /Footage/u })).toHaveAttribute('data-state', 'active');
});

test('rushes of videos the plan never listed go onto a new shoot of the day they were shot, which Undo takes away (J4)', async ({
    app,
    page,
    sandbox,
}) => {
    await call(page, 'create-song', { title: 'She Needs Help' });
    const shoot = writeShootFolder({ ...sandbox, root: join(sandbox.root, 'clips') });
    await answerDialogs(app, [shoot]);
    await openPage(page, '#/publishing?tab=footage');
    await page.locator('.footage-tab__toolbar').getByRole('button', { name: 'Import clips…' }).click();
    const target = page.getByRole('dialog', { name: 'Where do these clips go?' });
    await target.getByRole('combobox', { name: 'Where do these clips go?' }).click();
    await page.getByRole('option', { name: 'New shoot…' }).click();
    await expect(target.getByText('For videos the plan doesn’t list.', { exact: false })).toBeVisible();
    await target.getByRole('button', { name: 'Choose the folder…' }).click();
    const dialog = page.getByRole('dialog', { name: /^Import clips: Shoot of /u });
    await dialog.getByRole('button', { name: 'Import 5 clips' }).click();
    await expect(dialog).toContainText('Imported 5 clips.');
    await expect(page.locator('[data-batch-shoot]')).toContainText('5 clips');
    await dialog.getByRole('button', { name: 'Undo import' }).click();
    await expect(page.locator('[data-batch-shoot]')).toHaveCount(0);
    expect((await call(page, 'show-footage', {})).batchShoots).toEqual([]);
});

test('a posting step shows its clip line on What’s next and on the release plan, and the Show filter names every option (J12)', async () => {
    test.setTimeout(120_000);
    const sandbox = createSandbox();
    try {
        const world = await seedFootage(sandbox);
        const app = await launch(sandbox, { now: FOOTAGE_NOW });
        try {
            const page = await mainWindow(app);
            await call(page, 'import-clips', {
                target: { type: 'step', id: world.shootId },
                folder: world.folder,
                linkFolder: false,
                files: [
                    { path: 'snh_gtr_take1.mov', songId: world.ids.songs.snh, kind: 'guitar_playthrough' },
                    { path: 'snh perf chorus.mov', songId: world.ids.songs.snh, kind: 'performance' },
                ],
            });
            const next = await call(page, 'show-next', {});
            const step = [...next.overdue, ...next.thisWeek, ...next.nextWeek, ...next.later].find(
                (item) => item.kind === 'step' && item.overdue && item.video?.kind === 'performance',
            );
            expect(step?.kind).toBe('step');
            const stepId = step?.kind === 'step' ? step.id : '';
            const releaseId = step?.kind === 'step' ? step.release.id : '';
            const footage = await call(page, 'show-footage', {});
            const chorus = footage.clips.find((clip) => clip.link.name === 'snh perf chorus.mov')?.link.id ?? '';
            await call(page, 'set-post-clips', { postKey: `s:${stepId}`, linkIds: [chorus] });

            await openPage(page, '#/');
            await page.reload();
            await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
            const agendaRow = page.locator('[data-agenda-row]').filter({ hasText: 'Clip or live video posted' });
            await expect(agendaRow.locator('[data-clip-line]')).toHaveText('Clip: snh perf chorus.mov.');
            await agendaRow.getByRole('button', { name: 'More actions' }).click();
            await expect(page.getByRole('menuitem', { name: 'Pick clips…' })).toBeVisible();
            await page.keyboard.press('Escape');

            await openPage(page, `#/releases/${releaseId}?tab=plan`);
            const planRow = page.locator(`#step-${stepId}`);
            await expect(planRow.locator('[data-clip-line]')).toHaveText('Clip: snh perf chorus.mov.');

            await openPage(page, '#/publishing?tab=footage');
            await page.getByRole('combobox', { name: 'Show' }).click();
            await expect(page.getByRole('option')).toHaveText(['All', 'Ready', 'Picked', 'Used', 'Not sorted']);
        } finally {
            await app.close();
        }
    } finally {
        sandbox.dispose();
    }
});
