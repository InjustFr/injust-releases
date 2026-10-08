import { renameSync } from 'node:fs';
import { expect, test } from './support/app';
import { answerDialogs, call, clickMenuItem, toast, windowRefocused } from './support/helpers';
import { LibraryFixture } from '../support/LibraryFixture';

test('song folders in the music folder are imported as ideas, and found again as already imported', async ({ app, page, sandbox }) => {
    const library = LibraryFixture.build(sandbox.home);
    const untouched = library.fingerprints();
    await page.getByRole('link', { name: 'Library', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();

    await answerDialogs(app, [library.music]);
    await page.getByRole('button', { name: 'Add a library folder' }).click();
    const naming = page.getByRole('dialog', { name: 'Name this folder' });
    await expect(naming.getByLabel('Name')).toHaveValue('Music');
    await naming.getByRole('button', { name: 'Add folder' }).click();
    await expect(toast(page, 'Added Music.')).toBeVisible();
    const music = page.getByRole('listitem').filter({ hasText: '~/Music/Injust' });
    await expect(music).toContainText('0 linked files');

    await page.getByRole('button', { name: 'Import song folders…' }).click();
    const sheet = page.getByRole('dialog', { name: 'Import song folders' });
    const created = sheet.getByRole('region', { name: 'New songs' });
    await expect(created.getByRole('checkbox')).toHaveCount(4);
    for (const title of ['Break Me', 'Dark Anger', 'She needs help', 'Don’t know how to live my life']) {
        await expect(created.getByRole('checkbox', { name: title, exact: true })).toBeChecked();
    }
    await created.getByRole('checkbox', { name: 'Break Me', exact: true }).focus();
    await page.keyboard.press('ArrowDown');
    const darkAnger = created.getByRole('checkbox', { name: 'Dark Anger', exact: true });
    await expect(darkAnger).toBeFocused();
    await page.keyboard.press('Space');
    await expect(darkAnger).not.toBeChecked();
    await expect(sheet.getByRole('button', { name: 'Import 4 folders' })).toBeVisible();
    await page.keyboard.press('Space');
    await expect(darkAnger).toBeChecked();
    await expect(created).toContainText('Logic project Break Me.logicx');
    await expect(created).toContainText('Bounce Break Me - Mix 3.wav (Mix 3)');
    await expect(created).toContainText('No Logic project.');
    await expect(sheet.getByRole('region', { name: 'Versions of another folder' })).toContainText(
        'Links its Logic project to Don’t know how to live my life',
    );
    await expect(sheet.getByRole('region', { name: 'Collections' })).toContainText('Holds 2 song folders.');
    await expect(sheet.getByRole('region', { name: 'Skipped' })).toContainText('Old stuff');
    await expect(sheet).not.toContainText('.hidden');
    await expect(sheet).not.toContainText('Loose');

    await sheet.getByRole('button', { name: 'Import 5 folders' }).click();
    await expect(sheet).toContainText('Imported. Nothing in your folders was changed.');
    await expect(toast(page, 'Imported 4 songs and linked 10 files.')).toBeVisible();
    await sheet.getByRole('button', { name: 'Show the new songs' }).click();

    await expect(page).toHaveURL(/#\/songs\?state=idea$/);
    const rows = page.getByRole('table', { name: 'Songs' }).getByRole('row');
    await expect(rows).toHaveCount(5);
    for (const title of ['Break Me', 'Dark Anger', 'She needs help', 'Don’t know how to live my life']) {
        const row = rows.filter({ hasText: title });
        await expect(row).toContainText('New');
        await expect(row).toContainText('Ideation');
    }

    await clickMenuItem(app, 'Shift+CmdOrCtrl+I');
    await expect(sheet.getByRole('region', { name: 'Already imported' }).getByRole('checkbox')).toHaveCount(5);
    await expect(sheet.getByRole('region', { name: 'New songs' })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Import this collection' }).click();
    await expect(sheet.getByRole('region', { name: 'New songs' }).getByRole('checkbox')).toHaveCount(2);
    await sheet.getByRole('button', { name: '‹ Music' }).click();
    await expect(sheet.getByRole('region', { name: 'Already imported' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('link', { name: 'Library', exact: true }).click();
    await expect(music).toContainText('10 linked files');
    expect(library.fingerprints()).toEqual(untouched);
});

test('an import is undone from its report, and the songs it created are gone', async ({ page, sandbox }) => {
    const library = LibraryFixture.build(sandbox.home);
    await call(page, 'add-library-root', { path: library.music, name: 'Music' });
    await call(page, 'create-song', { title: 'Written by hand' });
    await page.getByRole('link', { name: 'Songs', exact: true }).click();
    await page.getByRole('button', { name: 'Import song folders' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Import song folders' });
    await sheet.getByRole('region', { name: 'New songs' }).getByRole('button', { name: 'Select none' }).click();
    await sheet.getByRole('region', { name: 'Versions of another folder' }).getByRole('button', { name: 'Select none' }).click();
    await sheet.getByRole('checkbox', { name: 'Dark Anger', exact: true }).click();
    await sheet.getByRole('button', { name: 'Import 1 folder' }).click();
    await expect(sheet.getByRole('definition')).toHaveText(['1', '0', '0', '2', '0']);

    await sheet.getByRole('button', { name: 'Undo import' }).click();
    await expect(sheet).toBeHidden();
    await expect(toast(page, 'Import undone. 1 song was removed')).toBeVisible();
    expect((await call(page, 'list-songs', {})).songs.map((song) => song.title)).toEqual(['Written by hand']);
});

test('a library folder that moved shows a banner until it is located again', async ({ app, page, sandbox }) => {
    const library = LibraryFixture.build(sandbox.home);
    await call(page, 'add-library-root', { path: library.music, name: 'Music' });
    const song = await call(page, 'create-song', { title: 'Break Me' });
    await call(page, 'link-files', { target: { type: 'song', id: song.id }, paths: [`${library.music}/Break Me`], kind: null });
    const release = await call(page, 'create-release', { title: 'Break Me', type: 'single', releaseOn: null, tone: null });
    await call(page, 'link-files', { target: { type: 'release', id: release.id }, paths: [`${library.music}/Break Me`], kind: null });

    renameSync(library.music, `${library.music} 2026`);
    await windowRefocused(app);
    const banner = page.getByRole('status').filter({ hasText: 'Music isn’t at ~/Music/Injust anymore.' });
    await expect(banner).toContainText('2 linked files point there.');

    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/releases/${release.id}?tab=files`);
    await expect(page.getByRole('heading', { level: 1, name: 'Break Me' })).toBeVisible();
    const files = page.getByRole('region', { name: 'Folder' });
    await expect(files).toContainText('The Music folder isn’t at ~/Music/Injust anymore.');
    await expect(files.getByRole('button', { name: 'Locate…' })).toHaveCount(0);
    await files.getByRole('button', { name: 'Open Library' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Not found at ~/Music/Injust.' })).toBeVisible();

    await answerDialogs(app, [`${library.music} 2026`]);
    await banner.getByRole('button', { name: 'Locate the folder…' }).click();
    await expect(toast(page, 'Music found again. 2 linked files follow it.')).toBeVisible();
    await expect(banner).toBeHidden();
    await expect(page.getByRole('listitem').filter({ hasText: '~/Music/Injust 2026' })).toContainText('2 linked files');
});

test('files in Nextcloud are proposed for the releases and songs, and linked only when chosen', async ({ app, page, sandbox }) => {
    const library = LibraryFixture.build(sandbox.home);
    await call(page, 'add-library-root', { path: library.nextcloud, name: 'Nextcloud' });
    await answerDialogs(app, [library.backup]);
    await call(page, 'choose-backup-folder', {});
    await call(page, 'create-release', { title: 'Darkest Memories', type: 'single', releaseOn: '2023-05-12', tone: null });
    const song = await call(page, 'create-song', { title: 'Break Me' });

    await page.getByRole('link', { name: 'Library', exact: true }).click();
    await page.getByRole('button', { name: 'Look in Nextcloud' }).click();
    const dialog = page.getByRole('dialog', { name: 'Files in Nextcloud for your songs and releases' });
    const release = dialog.getByRole('region', { name: 'Darkest Memories (Single)' });
    await expect(release.getByRole('checkbox', { name: 'Darkest Memories Release' })).toBeChecked();
    await expect(release.getByRole('listitem')).toHaveCount(3);
    await expect(release.getByRole('listitem').first()).toContainText('Named like the release');
    await expect(dialog.getByRole('region', { name: 'Break Me' })).toContainText('Its name starts with the song');
    await expect(dialog).not.toContainText('Mastering09');

    await release.getByRole('button', { name: 'Select none' }).click();
    await release.getByRole('checkbox', { name: 'Darkest Memories Release' }).click();
    await dialog.getByRole('button', { name: 'Link 2 files' }).click();
    await expect(toast(page, 'Linked 2 files.')).toBeVisible();

    const detail = await call(page, 'show-song', { id: song.id });
    expect(detail.masters.map((master) => [master.name, master.version])).toEqual([['Break me_Master02.wav', 2]]);
    const releases = await call(page, 'list-releases', {});
    const linked = await call(page, 'show-release', { id: releases.releases[0]?.id ?? '' });
    expect(linked.files.map((file) => file.name)).toEqual(['Darkest Memories Release']);
});
