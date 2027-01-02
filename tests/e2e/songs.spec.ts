import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import type { ChannelName, RequestOf, ResponseOf } from '../../src/contract/channels';
import { AudioFixtures } from '../support/AudioFixtures';
import { expect, launch, mainWindow, test } from './support/app';
import { chooseFromNativeMenu } from './support/helpers';

async function call<C extends ChannelName>(page: Page, channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> {
    return page.evaluate(
        async ([name, payload]) => {
            const envelope = await window.injust.invoke(name, payload);
            if (!envelope.ok) {
                throw new Error(envelope.error.type);
            }
            return envelope.data;
        },
        [channel, request] as const,
    );
}

async function answerOpenDialog(app: ElectronApplication, paths: string[]): Promise<void> {
    await app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: chosen });
    }, paths);
}

async function windowRefocused(app: ElectronApplication): Promise<void> {
    await app.evaluate(({ app: electronApp, BrowserWindow }) => {
        electronApp.emit('browser-window-focus', {}, BrowserWindow.getAllWindows()[0]);
    });
}

async function dropFile(page: Page, target: Locator, path: string): Promise<void> {
    await page.evaluate(() => {
        document.querySelector('[data-test="drop-input"]')?.remove();
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        input.dataset['test'] = 'drop-input';
        document.body.append(input);
    });
    await page.getByTestId('drop-input').setInputFiles(path);
    await target.evaluate((element) => {
        const file = document.querySelector<HTMLInputElement>('[data-test="drop-input"]')?.files?.[0];
        if (file === undefined) {
            throw new Error('no file to drop');
        }
        const transfer = new DataTransfer();
        transfer.items.add(file);
        for (const type of ['dragenter', 'dragover', 'drop']) {
            element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
        }
    });
}

const toast = (page: Page, text: string): Locator => page.getByTestId('toast').filter({ hasText: text });
const stages = (page: Page): Locator => page.getByRole('list', { name: 'Stages' });
const stage = (page: Page, name: string): Locator => stages(page).getByRole('listitem', { name, exact: true });

test('a song goes from idea to finished on its page, stage by stage', async ({ app, page }) => {
    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Songs', exact: true }).click();
    await expect(page.getByText('Bring in your song folders from Music › Injust, or start with one idea.')).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Add song' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add song' });
    await dialog.getByRole('textbox', { name: 'Title' }).fill('She Needs Help');
    await dialog.getByRole('button', { name: 'Add song' }).click();
    await expect(toast(page, 'Added She Needs Help.')).toBeVisible();
    await call(page, 'create-song', { title: 'Dark Anger' });
    await windowRefocused(app);
    await page.getByRole('button', { name: 'Ideas 2' }).click();
    await expect(page.getByText('2 songs: 0 in progress, 2 ideas, 0 finished.')).toBeVisible();
    expect(page.url()).toContain('state=idea');

    const searchBox = page.getByRole('searchbox', { name: 'Find a song' });
    await page.keyboard.press('/');
    await expect(searchBox).toBeFocused();
    await searchBox.fill('dark angr');
    await expect(page.getByText('No song matches “dark angr”. Check the spelling, or add it as a new song.')).toBeVisible();
    await page.getByRole('button', { name: 'Add “dark angr”' }).click();
    await expect(page.getByRole('dialog', { name: 'Add song' }).getByRole('textbox', { name: 'Title' })).toHaveValue('dark angr');
    await page.keyboard.press('Escape');
    await searchBox.fill('needs');
    const rows = page.getByRole('table', { name: 'Songs' }).locator('[data-song-row]');
    await expect(rows).toHaveCount(1);
    await searchBox.press('ArrowDown');
    await expect(rows.first()).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('heading', { level: 1, name: 'She Needs Help' })).toBeVisible();
    await expect(page.getByText('Ideation, stage 1 of 13, 0%.')).toBeVisible();
    await expect(page.getByText('Not on a release yet.')).toBeVisible();

    await stage(page, 'Ideation').getByRole('checkbox', { name: 'Ideation' }).click();
    await expect(page.getByText('Composition, stage 2 of 13, 7%.')).toBeVisible();

    const lyrics = stage(page, 'Lyrics');
    await expect(lyrics.getByRole('checkbox', { name: 'Lyrics' })).toBeDisabled();
    await expect(lyrics).toContainText('Start the vocal melody first.');
    await stage(page, 'Vocal melody').focus();
    await page.keyboard.press('p');
    await expect(lyrics).toContainText('Lyrics can be marked done once the vocal melody is done.');
    await lyrics.focus();
    await page.keyboard.press('p');
    await expect(lyrics.getByRole('checkbox', { name: 'Lyrics' })).toHaveAttribute('aria-checked', 'mixed');
    await page.keyboard.press('ArrowUp');
    await expect(stage(page, 'Vocal melody')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(stage(page, 'Vocal melody').getByRole('checkbox', { name: 'Vocal melody' })).toBeChecked();
    await expect(lyrics.getByRole('checkbox', { name: 'Lyrics' })).toBeEnabled();

    await page.getByRole('button', { name: 'Edit stages' }).click();
    const add = page.getByRole('textbox', { name: 'Add a stage' });
    await expect(add).toBeFocused();
    await add.fill('Re-amping');
    await add.press('Enter');
    await expect(toast(page, 'Added Re-amping.')).toBeVisible();
    await expect(stages(page).getByRole('listitem')).toHaveCount(14);
    await stage(page, 'Re-amping').focus();
    await page.keyboard.press('Alt+ArrowUp');
    await expect(stages(page).getByRole('listitem').nth(12)).toHaveAttribute('aria-label', 'Re-amping');
    await page.getByRole('textbox', { name: 'Name of Re-amping' }).fill('Reamping');
    await page.getByRole('textbox', { name: 'Name of Re-amping' }).press('Enter');
    await expect(stage(page, 'Reamping')).toBeVisible();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Add a stage' })).toBeHidden();

    await stage(page, 'Reamping').focus();
    await page.keyboard.press('s');
    await expect(stage(page, 'Reamping')).toContainText('Skipped');
    await page.keyboard.press('Backspace');
    const confirm = page.getByRole('alertdialog', { name: 'Remove Reamping?' });
    await expect(confirm).toContainText('No file is linked to it.');
    await confirm.getByRole('button', { name: 'Remove stage' }).click();
    await expect(stages(page).getByRole('listitem')).toHaveCount(13);
    await toast(page, 'Removed Reamping.').getByRole('button', { name: 'Undo' }).click();
    await expect(stage(page, 'Reamping')).toContainText('Skipped');
    await expect(stages(page).getByRole('listitem').nth(12)).toHaveAttribute('aria-label', 'Reamping');

    await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Complete all stages…' }).click();
    await page
        .getByRole('alertdialog', { name: 'Mark every open stage of She Needs Help as done?' })
        .getByRole('button', { name: 'Complete stages' })
        .click();
    await expect(toast(page, 'Marked every stage of She Needs Help as done.')).toBeVisible();
    await expect(page.getByText('Finished, no final master yet.')).toBeVisible();

    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Songs', exact: true }).click();
    await page.getByRole('button', { name: 'Finished 1' }).click();
    await expect(page.getByRole('table', { name: 'Songs' }).locator('[data-song-row]')).toHaveCount(1);
    await expect(page.getByRole('table', { name: 'Songs' })).toContainText('Finished, no final master');
});

test('a master is linked, played, compared with the mix, and relinked after it moved', async ({ app, page, sandbox }) => {
    const library = join(sandbox.root, 'library');
    const folder = join(library, 'LSFU');
    mkdirSync(folder, { recursive: true });
    const mix = AudioFixtures.toneWav(join(folder, 'LSFU Mix 7.wav'), { amplitude: 0.25 });
    const master = AudioFixtures.toneWav(join(folder, 'Break me_Master02.wav'), { amplitude: 0.5 });
    await call(page, 'add-library-root', { path: library, name: 'Music' });
    const { id } = await call(page, 'create-song', { title: 'Life’s So Fucked Up' });
    await page.evaluate((songId) => {
        window.location.hash = `#/songs/${songId}`;
    }, id);
    await expect(page.getByRole('heading', { level: 1, name: 'Life’s So Fucked Up' })).toBeVisible();
    await expect(page.getByText('Link the Logic project, demos, mixes and masters.', { exact: false })).toBeVisible();

    await answerOpenDialog(app, [mix]);
    await page.locator('#strip-actions').getByRole('button', { name: 'Link files' }).click();
    await expect(toast(page, 'Linked 1 file to Life’s So Fucked Up.')).toBeVisible();
    const mixes = page.getByRole('region', { name: 'Mixes' });
    await expect(mixes).toContainText('Mix 7');
    await expect(mixes).toContainText('New');
    await expect(page.getByText('No master yet. It goes on the Mastering stage when it arrives.')).toBeVisible();

    await dropFile(page, stage(page, 'Mastering'), master);
    await expect(toast(page, 'Linked 1 file to Life’s So Fucked Up.').last()).toBeVisible();
    const mastering = stage(page, 'Mastering');
    await expect(mastering).toContainText('1 master, none final');
    await mastering.getByRole('button', { name: 'Mark master 2 as final' }).click();
    await expect(toast(page, 'Master 2 is now the final master.')).toBeVisible();
    await expect(mastering).toContainText('Final master 2');
    const masters = page.getByRole('region', { name: 'Masters' });
    await expect(masters).toContainText('Final');
    await expect(masters).toContainText('Break me_Master02.wav');

    await masters.getByRole('button', { name: 'Play Master 2' }).click();
    const player = page.getByTestId('player');
    await expect(player).toBeVisible();
    await expect(player).toContainText('Life’s So Fucked Up');
    await expect(player).toContainText('/ 0:03');

    await masters.getByRole('button', { name: 'Compare with mix' }).click();
    const ab = player.getByRole('group', { name: 'Compare A and B' });
    await expect(ab.getByRole('button', { name: 'A Mix 7' })).toBeVisible();
    await expect(ab.getByRole('button', { name: 'B Master 2' })).toHaveAttribute('data-state', 'on');
    await player.getByRole('switch').click();
    await expect(player.getByRole('status')).toHaveText('B is 6.0 dB louder. It’s turned down while you compare.');
    await page.locator('#main').focus();
    await page.keyboard.press('a');
    await expect(ab.getByRole('button', { name: 'A Mix 7' })).toHaveAttribute('data-state', 'on');
    await page.keyboard.press('b');
    await expect(ab.getByRole('button', { name: 'B Master 2' })).toHaveAttribute('data-state', 'on');
    await player.getByRole('button', { name: 'Close player' }).click();
    await expect(player).toBeHidden();

    mkdirSync(join(folder, 'Old bounces'));
    renameSync(mix, join(folder, 'Old bounces', 'LSFU Mix 7.wav'));
    await windowRefocused(app);
    await expect(mixes).toContainText('This file is no longer at');
    await mixes.getByRole('button', { name: 'Locate…' }).click();
    const locate = page.getByRole('dialog', { name: 'Locate LSFU Mix 7.wav' });
    await expect(locate.getByRole('radio', { name: /Old bounces/ })).toBeChecked();
    await locate.getByRole('button', { name: 'Use this file' }).click();
    await expect(toast(page, 'Found it. The link is fixed.')).toBeVisible();
    await expect(mixes).not.toContainText('This file is no longer at');
    await expect(mixes.getByRole('button', { name: 'Play Mix 7' })).toBeVisible();

    await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(720, 560);
    });
    for (const [hash, heading] of [
        [`#/songs/${id}`, 'Life’s So Fucked Up'],
        ['#/songs', 'Songs'],
    ] as const) {
        await page.evaluate((target) => {
            window.location.hash = target;
        }, hash);
        await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
        expect(
            await page.evaluate(() => {
                const main = document.getElementById('main');
                return main !== null && main.scrollWidth <= main.clientWidth && document.documentElement.scrollWidth <= window.innerWidth;
            }),
        ).toBe(true);
    }
});

test('ideas are judged from the row menu and the song page, filtered, undone and kept after a restart', async ({ sandbox }) => {
    let app = await launch(sandbox);
    let page = await mainWindow(app);
    const liked = await call(page, 'create-song', { title: 'Dark Anger' });
    await call(page, 'create-song', { title: 'Red Flames' });
    await page.evaluate(() => {
        window.location.hash = '#/songs?state=idea';
    });
    const rows = page.getByRole('table', { name: 'Songs' }).locator('[data-song-row]');
    const row = rows.filter({ hasText: 'Dark Anger' });
    await expect(rows).toHaveCount(2);
    await chooseFromNativeMenu(app, 'My take: Like');
    await row.click({ button: 'right' });
    await expect(row).toContainText('Like');

    await row.getByRole('link').click();
    const closeness = page.getByRole('combobox', { name: 'How close it feels' });
    await closeness.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('option', { name: 'Nearly there' }).press('Enter');
    await expect(toast(page, 'Dark Anger, how close it feels: Nearly there.')).toBeVisible();
    await expect(page.getByText('Ideation, stage 1 of 13, 0%.')).toBeVisible();
    await toast(page, 'Nearly there').getByRole('button', { name: 'Undo' }).click();
    await expect(closeness).toHaveText('Not set');
    await closeness.click();
    await page.getByRole('option', { name: 'Nearly there' }).click();
    await page.goBack();
    await expect(row).toContainText('Like · Nearly there');

    const take = page.getByRole('combobox', { name: 'My take' });
    await take.click();
    await page.getByRole('option', { name: 'No take yet' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('Red Flames');
    expect(page.url()).toContain('take=none');
    await closeness.click();
    await page.getByRole('option', { name: 'Rough' }).click();
    await expect(page.getByText('No idea matches these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'All 2' }).click();
    await expect(rows).toHaveCount(2);
    expect(page.url()).not.toMatch(/take=|close=/);

    await page.getByRole('button', { name: 'Ideas 2' }).click();
    await expect(row).toContainText('Most viewed video: —');
    await expect(row).toHaveAccessibleName(/No view figures yet/);
    await expect(rows.filter({ hasText: 'Red Flames' })).not.toContainText('Most viewed video');
    const byViews = page.getByRole('combobox', { name: 'Sort by views' });
    await byViews.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('option', { name: 'YouTube Shorts' }).press('Enter');
    await expect(rows.first()).toContainText('Red Flames');
    expect(page.url()).toContain('sort=views.youtube_shorts');

    const shorts = join(sandbox.root, 'Table data.csv');
    writeFileSync(shorts, 'Content,Video title,Video publish time,Duration,Views\nTotal,,,,1000\nidea0000001,One,"Oct 2, 2025",20,1000\n');
    const preview = await call(page, 'preview-stats-import', { paths: [shorts] });
    await call(page, 'import-stats', {
        files: preview.files.map(({ path, entry, asOf, period }) => ({ path, entry, asOf, period, songId: null })),
    });
    const unmatched = (await call(page, 'show-stats', {})).unmatched[0];
    await call(page, 'match-stat-row', { rowId: unmatched?.id ?? '', to: { type: 'song', songId: liked.id } });
    await page.reload();
    await expect(rows.first()).toContainText('Dark Anger');
    for (const [choice, first] of [
        ['My take: Not sure', 'Red Flames'],
        ['My take: Like', 'Dark Anger'],
    ] as const) {
        await chooseFromNativeMenu(app, choice);
        await row.focus();
        await row.click({ button: 'right' });
        await expect(rows.first()).toContainText(first);
        await expect(row).toBeFocused();
    }

    await page.getByRole('button', { name: 'All 2' }).click();
    expect(page.url()).not.toContain('sort=');

    await app.close();
    app = await launch(sandbox);
    page = await mainWindow(app);
    expect(await call(page, 'show-song', { id: liked.id })).toMatchObject({ take: 'like', closeness: 'nearly_there', progress: 0 });
    await app.close();
});

test('ideas are reviewed one by one by ear, with the keyboard, and what is written is kept', async ({ app, page, sandbox }) => {
    const bounce = AudioFixtures.toneWav(join(sandbox.root, 'library', 'Break Me.wav'), { seconds: 30 });
    const project = join(sandbox.root, 'library', 'Red Flames.logicx');
    mkdirSync(project, { recursive: true });
    await call(page, 'create-song', { title: 'Dark Anger' });
    const silent = await call(page, 'create-song', { title: 'Red Flames' });
    const first = await call(page, 'create-song', { title: 'Break Me' });
    await call(page, 'link-files', { target: { type: 'song', id: first.id }, paths: [bounce], kind: 'mix' });
    await call(page, 'link-files', { target: { type: 'song', id: silent.id }, paths: [project], kind: null });
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        Object.assign(globalThis, { openedInTest: opened });
        shell.openPath = (path: string) => {
            opened.push(path);
            return Promise.resolve('');
        };
    });
    await page.evaluate(() => {
        window.location.hash = '#/songs?state=idea';
    });
    await page.getByRole('button', { name: 'Review ideas' }).press('Enter');

    const title = (name: string): Locator => page.getByRole('heading', { level: 1, name });
    const review = page.getByRole('main');
    const player = page.getByTestId('player');
    await expect(title('Break Me')).toBeVisible();
    await expect(review.getByText('1 of 3')).toBeVisible();
    await expect(player).toContainText('Break Me');
    await expect(review.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press('Space');
    await expect(review.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

    await page.keyboard.press('Digit1');
    await expect(toast(page, 'Break Me, my take: Like.')).toBeVisible();
    await page.keyboard.press('Digit6');
    await expect(toast(page, 'Break Me, how close it feels: Nearly there.')).toBeVisible();
    const notes = page.getByRole('textbox', { name: 'Notes' });
    await notes.focus();
    await page.keyboard.type('Keep the riff, n 1');
    await page.keyboard.press('Escape');
    await page.keyboard.press('n');

    await expect(title('Red Flames')).toBeVisible();
    await expect(player).toBeHidden();
    await expect(review.getByText('No bounce is linked to this idea.')).toBeVisible();
    await review.getByRole('button', { name: 'Open in Logic Pro' }).press('Space');
    await expect.poll(() => app.evaluate(() => (globalThis as unknown as { openedInTest: string[] }).openedInTest.length)).toBe(1);
    expect(await call(page, 'show-song', { id: first.id })).toMatchObject({
        take: 'like',
        closeness: 'nearly_there',
        notes: 'Keep the riff, n 1',
    });

    await notes.fill('Needs drums');
    await review.getByRole('button', { name: 'Close' }).click();
    await expect.poll(async () => (await call(page, 'show-song', { id: silent.id })).notes).toBe('Needs drums');
    await page.getByRole('button', { name: 'Review ideas' }).click();
    await expect(title('Red Flames')).toBeVisible();
    await expect(review.getByText('1 of 3')).toBeVisible();
    await page.keyboard.press('n');
    await expect(title('Dark Anger')).toBeVisible();
    await page.keyboard.press('n');
    await expect(title('Break Me').locator('span')).toBeFocused();
    await expect(review.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press('Space');
    await expect(review.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await page.keyboard.press('n');
    await expect(title('You have been through all 3 ideas.').locator('span')).toBeFocused();
    await expect(player).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(title('Songs')).toBeVisible();

    const reopen = async (): Promise<void> => {
        await page.getByRole('button', { name: 'Review ideas' }).click();
        await expect(title('Red Flames')).toBeVisible();
    };
    const stored = async (): Promise<string | null> => (await call(page, 'show-song', { id: silent.id })).notes;
    await reopen();
    await notes.fill('Left by the menu');
    await page.evaluate(() => {
        window.location.hash = '#/next';
    });
    await expect.poll(stored).toBe('Left by the menu');

    await page.evaluate(() => {
        window.location.hash = '#/songs?state=idea';
    });
    await reopen();
    await app.evaluate(({ ipcMain }) => {
        const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers;
        const original = handlers.get('edit-song');
        Object.assign(globalThis, { restoreInTest: () => handlers.set('edit-song', original) });
        handlers.set('edit-song', () => ({ ok: false, error: { type: 'shared.unexpected', params: {}, violations: [] } }));
    });
    await notes.fill('Refused for now');
    await review.getByRole('button', { name: 'Next' }).click();
    await page.keyboard.press('Escape');
    await expect(toast(page, 'Something went wrong').first()).toBeVisible();
    await expect(title('Red Flames')).toBeVisible();
    await expect(notes).toHaveValue('Refused for now');
    await app.evaluate(() => {
        (globalThis as unknown as { restoreInTest: () => void }).restoreInTest();
    });
    await review.getByRole('button', { name: 'Next' }).click();
    await expect(title('Dark Anger')).toBeVisible();
    expect(await stored()).toBe('Refused for now');
});

test('an idea becomes a single from its row menu, and the action goes away', async ({ app, page }) => {
    await call(page, 'create-song', { title: 'Break Me' });
    await windowRefocused(app);
    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Songs', exact: true }).click();
    const row = page.getByRole('table', { name: 'Songs' }).locator('[data-song-row]').filter({ hasText: 'Break Me' });
    await chooseFromNativeMenu(app, 'Make a single…');
    await row.click({ button: 'right' });
    const dialog = page.getByRole('dialog', { name: 'Make a single from Break Me' });
    const title = dialog.getByRole('textbox', { name: 'Title' });
    await expect(title).toHaveValue('Break Me');
    await title.fill(' ');
    await title.press('Enter');
    await expect(dialog.getByRole('alert')).toBeVisible();
    await title.fill('Break Me');
    await title.press('Enter');
    await expect(toast(page, 'Created Break Me.')).toBeVisible();
    await expect(page).toHaveURL(/#\/releases\//);

    await page.getByRole('navigation', { name: 'Navigation' }).getByRole('link', { name: 'Songs', exact: true }).click();
    await row.getByRole('link').first().click();
    await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click();
    await expect(page.getByRole('menuitem', { name: 'Edit details…' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Make a single…' })).toHaveCount(0);
});
