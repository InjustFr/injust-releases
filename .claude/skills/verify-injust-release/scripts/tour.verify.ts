import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { AudioFixtures } from '../../../../tests/support/AudioFixtures';
import { renameSync } from 'node:fs';
import { LibraryFixture } from '../../../../tests/support/LibraryFixture';
import { createSandbox, expect, launch, mainWindow, test } from '../../../../tests/e2e/support/app';
import { answerDialogs, call, clickMenuItem, windowRefocused, toast } from '../../../../tests/e2e/support/helpers';
import { seedSheet } from '../../../../tests/e2e/support/sheet';
import { FOOTAGE_NOW, seedFootage } from '../../../../tests/e2e/support/footage';
import { clickMenuLabel, openStatsApp, plannedVideos, statsPaths, writeStatsFiles } from '../../../../tests/e2e/support/stats';
import { DEMO_NOW, openPage, seedDemo } from '../../../../tests/e2e/support/demo';
import { dialog, menu, see, shot, visit } from './tour-kit';

test('tour 1: first run, empty app, shell, menus and shortcuts', async () => {
    test.setTimeout(120_000);
    const sandbox = createSandbox();
    const app = await launch(sandbox);
    try {
        const page = await mainWindow(app, { onboard: false });
        await expect.soft(page.getByText('Where are your files?')).toBeVisible();
        await see(page, 'welcome', page.getByRole('button', { name: 'Start' }), page.getByText('Nothing in these folders is ever moved, renamed or changed.'));
        await shot(page, 'welcome');
        await page.getByRole('button', { name: 'Start' }).click();
        await expect.soft(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();
        await expect.soft(page.getByText('Bring in your song folders, then add the release you’re working on.')).toBeVisible();
        await shot(page, 'next-empty');

        await visit(page, '#/releases', 'Releases', 'releases-empty');
        await expect.soft(page.getByText('Your discography starts here.', { exact: false })).toBeVisible();
        await visit(page, '#/songs', 'Songs', 'songs-empty');
        await visit(page, '#/publishing', 'Publishing', 'publishing-empty');
        await visit(page, '#/library', 'Library', 'library-empty');
        await visit(page, '#/settings', 'Settings', 'settings');
        await visit(page, '#/credits', 'Credits and licences', 'credits');
        await visit(page, '#/nope', 'This page doesn’t exist', 'not-found');
        await page.getByRole('button', { name: 'Go to What’s next' }).click();
        await expect.soft(page.getByRole('heading', { level: 1, name: 'What’s next' })).toBeVisible();

        const nav = page.getByRole('navigation', { name: 'Navigation' });
        await see(page, 'sidebar', nav.getByRole('link', { name: /What’s next/ }), nav.getByRole('link', { name: 'Releases', exact: true }), nav.getByRole('link', { name: 'Songs', exact: true }), nav.getByRole('link', { name: 'Publishing', exact: true }), nav.getByRole('link', { name: 'Library', exact: true }), nav.getByRole('link', { name: 'Settings' }), nav.getByText('Coming out'), nav.getByText('Nothing scheduled.'));
        for (const [keys, heading] of [['Meta+2', 'Releases'], ['Meta+3', 'Songs'], ['Meta+4', 'Publishing'], ['Meta+5', 'Library'], ['Meta+,', 'Settings'], ['Meta+1', 'What’s next']] as const) {
            await clickMenuItem(app, keys.replace('Meta', 'CmdOrCtrl'));
            await expect.soft(page.getByRole('heading', { level: 1, name: heading, exact: true }), `menu ${keys}`).toBeVisible();
        }
        await page.getByRole('button', { name: 'Back' }).click();
        await page.getByRole('button', { name: 'Forward' }).click();
        await page.locator('#main').focus();
        await page.keyboard.press('Control+Meta+s');
        await expect.soft(page.locator('.shell--rail'), 'sidebar rail after Ctrl+Cmd+S').toHaveCount(1);
        await shot(page, 'sidebar-rail');
        await page.keyboard.press('Control+Meta+s');
        await expect.soft(page.locator('.shell--rail')).toHaveCount(0);

        await page.locator('#main').focus();
        await dialog(page, 'Keyboard shortcuts', async () => page.keyboard.press('?'), 'shortcuts');
        await dialog(page, 'Keyboard shortcuts', () => clickMenuItem(app, 'CmdOrCtrl+/'), 'shortcuts-menu');

        await dialog(page, 'New release', () => clickMenuItem(app, 'Shift+CmdOrCtrl+N'), 'new-release');
        await dialog(page, 'Add song', () => clickMenuItem(app, 'CmdOrCtrl+N'), 'add-song');

        const library = join(sandbox.root, 'Music', 'Injust');
        const folder = join(library, 'Break Me');
        mkdirSync(folder, { recursive: true });
        AudioFixtures.silentWav(join(folder, 'Break Me Mix 1.wav'));
        await visit(page, '#/library', 'Library', 'library-empty');
        await answerDialogs(app, [library]);
        await dialog(page, 'Name this folder', () => page.getByRole('button', { name: 'Add a library folder' }).click(), 'library-name-folder');
        await page.getByRole('button', { name: 'Add a library folder' }).click();
        await page.getByRole('dialog', { name: 'Name this folder' }).getByRole('button', { name: 'Add folder' }).click();
        await expect.soft(page.getByText('Added ', { exact: false }).first()).toBeVisible();
        await shot(page, 'library-with-root');
        await dialog(page, 'Import song folders', () => page.getByRole('button', { name: 'Import song folders…' }).click(), 'import-wizard');
        await dialog(page, /^Files in .* for your songs and releases$/, () => page.getByRole('button', { name: /^Look in / }).click(), 'link-suggestions');
        await call(page, 'create-song', { title: 'Break Me' });
        await visit(page, '#/settings', 'Settings', 'settings-after');
    } finally {
        await app.close();
        sandbox.dispose();
    }
});

test('tour 2: seeded catalogue, What’s next, releases, songs, publishing, series, settings', async () => {
    test.setTimeout(240_000);
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        const page = await mainWindow(app);
        const main = page.getByRole('main');
        const nav = page.getByRole('navigation', { name: 'Navigation' });

        await visit(page, '#/next', 'What’s next', 'next');
        await see(page, 'next sections', page.getByRole('heading', { name: 'Steps and videos' }), page.getByRole('heading', { name: 'In the studio' }), page.getByRole('heading', { level: 3, name: 'Late' }), page.getByRole('heading', { level: 3, name: /^This week/ }), page.getByRole('button', { name: /^Show \d+ more, until/ }), page.getByRole('button', { name: 'Add song' }).first());
        await menu(page, main.getByRole('button', { name: 'More actions' }).first(), [/Open in the plan|Edit step|Mark as in progress/], 'next-row-menu');
        await see(page, 'sidebar releases', nav.getByRole('link', { name: /Untitled EP/ }), nav.getByRole('link', { name: /Life’s So Fucked Up/ }));

        await visit(page, '#/releases', 'Releases', 'releases');
        await see(page, 'shelf', page.getByRole('region', { name: 'Albums and EPs' }), page.getByRole('region', { name: 'Singles' }), page.getByText('Sleeve sizes follow the record formats', { exact: false }), page.getByRole('button', { name: 'New release' }).first());

        await visit(page, `#/releases/${ids.ep}`, 'Untitled EP', 'release-overview');
        const tabs = page.getByRole('tablist');
        await see(page, 'release tabs', tabs.getByRole('tab', { name: 'Overview' }), tabs.getByRole('tab', { name: /^Plan/ }), tabs.getByRole('tab', { name: 'Files' }), tabs.getByRole('tab', { name: /^Sheet/ }));
        await see(page, 'overview parts', page.getByRole('heading', { name: 'Next on the plan' }), page.getByRole('heading', { name: 'Checks' }), page.getByRole('heading', { name: 'Notes' }), page.getByRole('list', { name: 'Tracklist' }), page.getByRole('button', { name: 'Add songs' }), page.getByRole('button', { name: 'Mark a track as single' }), page.getByRole('button', { name: 'Link the artwork' }));
        const header = page.locator('#strip-actions').getByRole('button', { name: 'More actions' });
        await menu(page, header, ['Edit release…', 'Change type…', 'Edit genres…', 'Delete release…'], 'release-menu');
        await dialog(page, 'Edit release', async () => { await header.click(); await page.getByRole('menuitem', { name: 'Edit release…' }).click(); }, 'dialog-edit-release');
        await dialog(page, 'Change type', async () => { await header.click(); await page.getByRole('menuitem', { name: 'Change type…' }).click(); }, 'dialog-change-type');
        await dialog(page, /^Genres:/, async () => { await header.click(); await page.getByRole('menuitem', { name: 'Edit genres…' }).click(); }, 'dialog-genres');
        await dialog(page, /release date$/i, () => page.getByRole('button', { name: 'Change release date' }).first().click(), 'dialog-release-date');
        await dialog(page, 'Delete Untitled EP?', async () => { await header.click(); await page.getByRole('menuitem', { name: 'Delete release…' }).click(); }, 'confirm-delete-release', 'alertdialog');
        await page.getByRole('button', { name: 'Mark a track as single' }).click();
        await see(page, 'mark single menu', page.getByRole('menuitem', { name: 'She Needs Help' }));
        await page.getByRole('menuitem', { name: 'She Needs Help' }).click();
        await expect.soft(page.getByRole('dialog', { name: 'Release She Needs Help as a single' })).toBeVisible();
        await shot(page, 'dialog-promote-single');
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Add songs' }).click();
        await expect.soft(page.getByRole('combobox', { name: 'Add songs to Untitled EP' })).toBeVisible();
        await shot(page, 'add-songs-combobox');
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');

        await visit(page, `#/releases/${ids.single}`, 'Life’s So Fucked Up', 'release-single');
        await see(page, 'single parts', page.getByText('Single from Untitled EP', { exact: false }));
        const singleHeader = page.locator('#strip-actions').getByRole('button', { name: 'More actions' });
        await menu(page, singleHeader, ['Detach from Untitled EP', 'Delete release…'], 'single-menu');
        await see(page, 'catch-up banner', page.getByRole('button', { name: 'Mark them done…' }), page.getByRole('button', { name: 'Skip them…' }));
        await dialog(page, /^Mark \d+ overdue steps as done\?/, () => page.getByRole('button', { name: 'Mark them done…' }).click(), 'confirm-catch-up', 'alertdialog');

        await visit(page, `#/releases/${ids.ep}?tab=plan`, 'Untitled EP', 'plan-weeks');
        await see(page, 'plan', page.getByRole('button', { name: 'Weeks' }), page.getByRole('button', { name: 'Phases' }), page.getByRole('button', { name: 'Add a step' }));
        const stepRow = page.locator('[data-plan-row]').filter({ hasText: 'Visual brief written' }).first();
        await menu(page, stepRow.getByRole('button', { name: 'More actions' }), ['Edit step…', 'Mark as in progress', 'Skip step', 'Link files…', 'Move to another day…', 'Fix this date'], 'plan-step-menu');
        await dialog(page, 'Add a step', () => page.getByRole('button', { name: 'Add a step' }).click(), 'dialog-add-step');
        await dialog(page, 'Edit step', async () => { await stepRow.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Edit step…' }).click(); }, 'dialog-edit-step');
        await dialog(page, /^Move /, async () => { await stepRow.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Move to another day…' }).click(); }, 'dialog-move-step');
        await visit(page, `#/releases/${ids.ep}?tab=plan&plan=phases`, 'Untitled EP', 'plan-phases');
        await see(page, 'phases', page.getByRole('heading', { name: 'Production' }), page.getByRole('heading', { name: 'Release week' }));
        await visit(page, `#/releases/${ids.ep}?tab=files`, 'Untitled EP', 'release-files');
        await see(page, 'release files', page.getByRole('button', { name: 'Link files' }).first());

        await visit(page, '#/songs', 'Songs', 'songs');
        await see(page, 'songs', page.getByRole('searchbox', { name: 'Find a song' }), page.getByRole('button', { name: /^All 6/ }), page.getByRole('button', { name: /^Ideas/ }), page.getByRole('button', { name: /^In progress/ }), page.getByRole('button', { name: /^Finished/ }), page.getByRole('button', { name: /^Shelved/ }), page.getByRole('table', { name: 'Songs' }), page.getByRole('button', { name: 'Import song folders' }));
        await page.getByRole('button', { name: 'Progress', exact: true }).click();
        await page.getByRole('button', { name: 'Needed by', exact: true }).click();
        await dialog(page, 'Add song', () => page.getByRole('button', { name: 'Add song' }).first().click(), 'dialog-add-song');

        await visit(page, `#/songs/${ids.songs.lsfu}`, 'Life’s So Fucked Up', 'song');
        await see(page, 'song parts', page.getByRole('heading', { name: 'Stages' }), page.getByRole('heading', { name: 'Files' }), page.getByRole('heading', { name: 'Notes' }), page.getByRole('heading', { name: 'Lyrics' }), page.getByRole('button', { name: 'Add tempo' }), page.getByRole('button', { name: 'Edit release info…' }), page.getByRole('button', { name: 'Edit credits…' }), page.getByRole('button', { name: 'Import clips…' }), page.getByRole('button', { name: 'Edit stages' }));
        const songMenu = page.locator('#strip-actions').getByRole('button', { name: 'More actions' });
        await menu(page, songMenu, ['Edit details…', 'Link a Logic project…', 'Link a folder…', 'Complete all stages…', 'Delete song…'], 'song-menu');
        await dialog(page, 'Song details', () => page.getByRole('button', { name: 'Add tempo' }).click(), 'dialog-song-details');
        await dialog(page, /^Release info:/, () => page.getByRole('button', { name: 'Edit release info…' }).click(), 'dialog-release-info');
        await dialog(page, /^Credits:/, () => page.getByRole('button', { name: 'Edit credits…' }).click(), 'dialog-credits');
        const stageList = page.getByRole('list', { name: 'Stages' });
        await menu(page, page.locator('[data-stage-row]').filter({ hasText: 'Mixing' }).first().getByRole('button', { name: 'More actions' }), ['Mark as in progress', 'Skip stage', 'Rename', 'Link files…'], 'stage-menu');
        await page.getByRole('button', { name: 'Edit stages' }).click();
        await expect.soft(page.getByRole('textbox', { name: 'Add a stage' })).toBeVisible();
        await shot(page, 'stages-editing');
        await page.getByRole('button', { name: 'Done', exact: true }).click();
        await dialog(page, 'Mark every open stage of Life’s So Fucked Up as done?', async () => { await songMenu.click(); await page.getByRole('menuitem', { name: 'Complete all stages…' }).click(); }, 'confirm-complete-stages', 'alertdialog');

        const loose = await call(page, 'create-song', { title: 'Loose Idea' });
        await visit(page, `#/songs/${loose.id}`, 'Loose Idea', 'song-loose');
        await dialog(page, 'Add Loose Idea to a release', () => page.getByRole('button', { name: 'Add to a release…' }).click(), 'dialog-add-to-release');
        await dialog(page, 'Make a single from Loose Idea', async () => { await page.locator('#strip-actions').getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Make a single…' }).click(); }, 'dialog-make-single');
        await menu(page, page.locator('#strip-actions').getByRole('button', { name: 'More actions' }), ['Shelve song'], 'song-menu-shelve');

        await visit(page, '#/publishing', 'Publishing', 'publishing');
        const pubTabs = page.getByRole('tablist');
        await see(page, 'publishing parts', pubTabs.getByRole('tab', { name: 'Plan' }), pubTabs.getByRole('tab', { name: 'Footage' }), pubTabs.getByRole('tab', { name: /^Stats/ }), pubTabs.getByRole('tab', { name: 'Series' }), page.getByRole('heading', { name: 'Posts' }), page.getByRole('heading', { name: 'In rotation' }), page.getByRole('heading', { name: 'Next shoot' }), page.getByRole('heading', { name: 'Shoots' }), page.getByRole('heading', { name: 'Every post' }), page.getByRole('button', { name: 'Add a post' }), page.getByRole('button', { name: 'Promote a song…' }));
        const post = page.locator('[data-post-key]').first();
        await menu(page, post.getByRole('button', { name: 'More actions' }), ['Edit post…', 'Mark as in progress', 'Skip post', 'Move to another day…', 'Swap with another video…'], 'post-menu');
        await dialog(page, 'Edit post', async () => { await post.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Edit post…' }).click(); }, 'dialog-edit-post');
        await dialog(page, /^Move /, async () => { await post.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Move to another day…' }).click(); }, 'dialog-move-post');
        await dialog(page, /^Swap /, async () => { await post.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Swap with another video…' }).click(); }, 'dialog-swap-post');
        await dialog(page, 'Add a post', () => page.getByRole('button', { name: 'Add a post' }).click(), 'dialog-add-post');
        await dialog(page, 'Promote a song', () => page.getByRole('button', { name: 'Promote a song…' }).click(), 'dialog-promote-song');
        await dialog(page, 'Mark the shoot', () => page.getByRole('button', { name: 'Mark as shot…' }).first().click(), 'dialog-mark-shoot');
        const rotation = page.getByRole('region', { name: 'In rotation' });
        await menu(page, rotation.getByRole('button', { name: 'More actions' }).first(), ['Stop promoting on…'], 'rotation-menu');
        await dialog(page, /^Stop promoting /, async () => { await rotation.getByRole('button', { name: 'More actions' }).first().click(); await page.getByRole('menuitem', { name: 'Stop promoting on…' }).click(); }, 'dialog-stop-promoting');

        await visit(page, '#/publishing?tab=footage', 'Publishing', 'footage-empty');
        await visit(page, '#/publishing?tab=stats', 'Publishing', 'stats-empty');
        await see(page, 'stats empty', page.getByText('No stats imported yet.', { exact: false }), page.getByRole('button', { name: 'Import stats files…' }).first());
        await visit(page, '#/publishing?tab=series', 'Publishing', 'series-tab');
        await dialog(page, 'The rhythm feeds…', () => page.getByRole('button', { name: 'Change…' }).click(), 'dialog-rhythm');
        await page.getByRole('button', { name: 'New series…' }).click();
        const series = page.getByRole('dialog', { name: 'New series' });
        await expect.soft(series).toBeVisible();
        await shot(page, 'dialog-new-series');
        await series.getByRole('textbox', { name: 'Name' }).fill('Riff of the week');
        await series.getByRole('textbox', { name: 'Premise' }).fill('One riff, one take.');
        await series.getByRole('textbox', { name: 'Rules' }).fill('Under 30 seconds.');
        await series.getByRole('button', { name: 'Create series' }).click();
        await expect.soft(toast(page, 'Riff of the week created.')).toBeVisible();
        await shot(page, 'series-created');
        const seriesRow = page.locator('[data-series-id]').filter({ hasText: 'Riff of the week' }).first();
        await menu(page, seriesRow.getByRole('button', { name: 'More actions' }), ['Edit…', 'Add an episode…', 'Pause', 'Feed the rhythm with it', 'Delete…'], 'series-menu');

        await visit(page, '#/settings', 'Settings', 'settings');
        await see(page, 'settings sections', ...['Language', 'Appearance', 'Artist', 'People you credit', 'Library folders', 'Publishing', 'Backups', 'Tasks', 'Data', 'About'].map((name) => page.getByRole('heading', { name, exact: true })));
        await page.getByRole('radio', { name: 'Dark' }).click();
        await shot(page, 'settings-dark');
        await page.getByRole('radio', { name: 'Match macOS' }).click();
        await dialog(page, 'Keyboard shortcuts', () => page.getByRole('button', { name: 'Keyboard shortcuts ›' }).click(), 'settings-shortcuts');
        await page.getByRole('link', { name: 'Credits and licences ›' }).click();
        await expect.soft(page.getByRole('heading', { level: 1, name: 'Credits and licences' })).toBeVisible();
        await app.close();
    } finally {
        sandbox.dispose();
    }
});

test('tour 3: release sheet, credits, linked files, player, settings people', async () => {
    test.setTimeout(240_000);
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const app = await launch(sandbox, { now: DEMO_NOW });
        const page = await mainWindow(app);
        await seedSheet(page, sandbox.root, ids);
        const strip = page.locator('#strip-actions');

        await visit(page, `#/releases/${ids.ep}?tab=sheet`, 'Untitled EP', 'sheet');
        await see(page, 'sheet blocks', page.getByRole('heading', { name: 'DistroKid' }), page.getByRole('heading', { name: 'SACEM' }), page.getByRole('heading', { name: 'Release', exact: true }), page.getByRole('heading', { name: 'Tracks' }), page.getByRole('button', { name: 'Save as text…' }), page.getByRole('button', { name: 'Copy Release title' }));
        await page.getByRole('button', { name: 'Copy Release title' }).click();
        await expect.soft(page.getByText('Copied: Release title')).toBeVisible();
        await dialog(page, /^Genres:/, () => page.getByRole('button', { name: 'Edit Primary genre' }).click(), 'dialog-sheet-genres');
        await dialog(page, /^Release info:/, () => page.getByRole('button', { name: 'Edit Version' }).first().click(), 'dialog-sheet-release-info');
        await dialog(page, /^Credits:/, () => page.getByRole('button', { name: 'Edit Producer' }).first().click(), 'dialog-sheet-credits');
        await dialog(page, /^Declared to SACEM:/, () => page.getByRole('button', { name: 'Mark as declared…' }).first().click(), 'dialog-declare');
        await answerDialogs(app, [join(sandbox.root, 'sheet.txt')]);
        await page.getByRole('button', { name: 'Save as text…' }).click();
        await expect.soft(page.getByTestId('toast').filter({ hasText: 'Saved the sheet to' })).toBeVisible();

        await visit(page, `#/releases/${ids.ep}?tab=files`, 'Untitled EP', 'release-files-linked');
        await see(page, 'artwork region', page.getByRole('region', { name: 'Artwork' }));
        await dialog(page, /cover v4/, () => page.getByRole('region', { name: 'Artwork' }).getByRole('button', { name: /^Preview/ }).click(), 'file-preview');

        await visit(page, `#/songs/${ids.songs.lsfu}`, 'Life’s So Fucked Up', 'song-with-files');
        const masters = page.getByRole('region', { name: 'Masters' });
        await see(page, 'masters', masters, masters.getByRole('button', { name: /^Play / }).first());
        await menu(page, masters.getByRole('button', { name: 'More actions' }).first(), ['Change kind…', 'Rename…', 'Set version…', 'Unlink'], 'file-menu');
        await dialog(page, /^Rename /, async () => { await masters.getByRole('button', { name: 'More actions' }).first().click(); await page.getByRole('menuitem', { name: 'Rename…' }).click(); }, 'dialog-rename-file');
        await masters.getByRole('button', { name: /^Play / }).first().click();
        await expect.soft(page.getByTestId('player')).toBeVisible();
        await shot(page, 'player');
        await page.getByTestId('player').getByRole('button', { name: 'Close player' }).click();
        await dialog(page, /^Credits:/, () => strip.getByRole('button', { name: 'More actions' }).click().then(() => page.keyboard.press('Escape')).then(() => page.getByRole('button', { name: 'Edit credits…' }).click()), 'dialog-credits-filled');
        await page.getByRole('button', { name: 'Edit credits…' }).click();
        const credits = page.getByRole('dialog', { name: /^Credits:/ });
        await see(page, 'credits dialog parts', credits.getByRole('button', { name: 'Add a writer' }), credits.getByRole('button', { name: 'Add a credit' }));
        await page.keyboard.press('Escape');

        await visit(page, '#/settings', 'Settings', 'settings-filled');
        await dialog(page, 'Add a person', () => page.getByRole('button', { name: 'Add a person…' }).click(), 'dialog-add-person');
        await page.getByRole('combobox', { name: 'Language' }).click();
        await shot(page, 'settings-language');
        await page.getByRole('option', { name: 'Français' }).click();
        await expect.soft(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
        await shot(page, 'settings-french');
        await app.close();
    } finally {
        sandbox.dispose();
    }
});

test('tour 4: footage library', async () => {
    test.setTimeout(240_000);
    const sandbox = createSandbox();
    try {
        const world = await seedFootage(sandbox);
        const app = await launch(sandbox, { now: FOOTAGE_NOW });
        const page = await mainWindow(app);
        await answerDialogs(app, [world.folder]);
        const performance = (await call(page, 'show-series', {})).series.find((entry) => entry.feedsRhythm);
        await call(page, 'edit-series', { seriesId: performance?.id ?? '', name: performance?.name ?? '', premise: null, rules: null, videosPerShoot: 20, videos: performance?.videos ?? [] });

        await visit(page, '#/publishing?tab=footage', 'Publishing', 'footage-empty-shoots');
        await see(page, 'footage empty', page.getByText('No video linked yet.', { exact: false }), page.getByRole('button', { name: 'Import clips…' }).first());
        const shoot = page.locator('[data-shoot="video_shoot"]').filter({ hasText: 'Untitled EP' });
        await dialog(page, /^Import clips: Video shoot/, () => shoot.getByRole('button', { name: 'Import clips…' }).click(), 'dialog-import-clips');
        await shoot.getByRole('button', { name: 'Import clips…' }).click();
        const importing = page.getByRole('dialog', { name: /^Import clips: Video shoot/ });
        await importing.getByRole('button', { name: 'Import 5 clips' }).click();
        await shot(page, 'import-clips-report');
        await importing.getByRole('button', { name: 'Done' }).click();
        await expect.soft(shoot).toContainText('5 clips');
        await shot(page, 'footage-with-clips');
        await see(page, 'filters', page.getByRole('button', { name: /^Show/ }).first());
        const clip = page.locator('[data-clip-row]').filter({ hasText: 'snh_gtr_take1.mov' });
        await menu(page, clip.getByRole('button', { name: 'More actions' }), ['Tag…', 'Pick for a post…', 'Mark as used…', 'Quick Look'], 'clip-menu');
        await dialog(page, /^Tag /, async () => { await clip.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Tag…' }).click(); }, 'dialog-tag-clip');
        await dialog(page, /^Pick /, async () => { await clip.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Pick for a post…' }).click(); }, 'dialog-pick-post');
        await dialog(page, /^Mark .* as used/, async () => { await clip.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Mark as used…' }).click(); }, 'dialog-mark-used');
        await clip.getByRole('checkbox', { name: 'Select snh_gtr_take1.mov' }).click();
        await expect.soft(page.locator('[data-clip-bar]')).toContainText('1 clip selected.');
        await shot(page, 'clip-bulk-bar');
        await visit(page, `#/songs/${world.ids.songs.snh}`, 'She Needs Help', 'song-footage');
        await see(page, 'song footage', page.getByText('Footage', { exact: true }).first());
        await app.close();
    } finally {
        sandbox.dispose();
    }
});

test('tour 5: stats import, matching and results', async () => {
    test.setTimeout(240_000);
    const sandbox = createSandbox();
    try {
        const ids = await seedDemo(sandbox);
        const files = writeStatsFiles(sandbox, await plannedVideos(sandbox));
        const { app, page } = await openStatsApp(sandbox);
        await visit(page, '#/publishing?tab=stats', 'Publishing', 'stats-before-import');
        await answerDialogs(app, statsPaths(files));
        await dialog(page, 'Import stats files', () => page.getByRole('button', { name: 'Import stats files…' }).first().click(), 'dialog-import-stats');
        await page.getByRole('button', { name: 'Import stats files…' }).first().click();
        await page.getByRole('dialog', { name: 'Import stats files' }).getByRole('button', { name: /^Import \d+ files?$/ }).click();
        await expect.soft(page.getByRole('heading', { name: 'To match' })).toBeVisible();
        await shot(page, 'stats-imported');
        await see(page, 'stats parts', page.getByRole('heading', { name: 'To match' }), page.getByRole('heading', { name: 'Files' }));
        const view = (name: string) => page.getByRole('tablist', { name: 'Stats views' }).getByRole('tab', { name: new RegExp(`^${name}`) });
        for (const [tab, heading] of [['All platforms', 'Last 28 days'], ['By platform', 'Overview'], ['Videos', 'By series'], ['Spotify', 'Spotify, songs']] as const) {
            await view(tab).click();
            await see(page, `stats ${tab}`, page.getByRole('heading', { name: heading, exact: true }));
            await shot(page, `stats-${tab.toLowerCase().replace(' ', '-')}`);
        }
        await view('Files').click();
        const row = page.locator('[data-stat-row]').first();
        await see(page, 'to-match buttons', row.getByRole('button', { name: 'Song…' }), row.getByRole('button', { name: 'Post…' }), row.getByRole('button', { name: 'Ignore' }));
        await dialog(page, 'Match to a song', () => row.getByRole('button', { name: 'Song…' }).click(), 'dialog-match-song');
        await dialog(page, 'Match to a post', () => row.getByRole('button', { name: 'Post…' }).click(), 'dialog-match-post');
        await dialog(page, 'Remove this import?', async () => { await page.locator('#stats-files').locator('xpath=following-sibling::*').getByRole('button', { name: 'More actions' }).first().click(); await page.getByRole('menuitem', { name: 'Remove import…' }).click(); }, 'confirm-remove-import', 'alertdialog');
        await visit(page, `#/releases/${ids.ep}`, 'Untitled EP', 'release-results');
        await visit(page, `#/songs/${ids.songs.dm}`, 'Darkest Memories', 'song-results');
        await visit(page, `#/releases/${ids.ep}?tab=plan`, 'Untitled EP', 'plan-with-stats');
        await dialog(page, /^Promotion review/, () => page.getByRole('button', { name: 'Review the songs…' }).first().click(), 'dialog-promotion-review');
        await clickMenuLabel(app, 'Import Stats Files…').catch(() => undefined);
        await openPage(page, '#/next');
        await app.close();
    } finally {
        sandbox.dispose();
    }
});

test('tour 6: release day, library, import wizard, missing folder and file, settings controls', async ({ app, page, sandbox }) => {
    test.setTimeout(240_000);
    const release = await call(page, 'create-release', { title: 'Out Today EP', type: 'ep', releaseOn: '2026-10-08', tone: null });
    for (const title of ['Break Me', 'She Needs Help']) {
        const song = await call(page, 'create-song', { title });
        await call(page, 'add-track', { releaseId: release.id, songId: song.id });
    }
    await page.reload();
    await expect.soft(page.getByRole('dialog', { name: 'Out Today EP is out.' }), 'release-day dialog').toBeVisible();
    await shot(page, 'release-day-dialog');
    await page.getByRole('button', { name: 'Continue' }).click();

    const library = LibraryFixture.build(sandbox.home);
    await visit(page, '#/library', 'Library', 'library-empty-state');
    await answerDialogs(app, [library.music]);
    await page.getByRole('button', { name: 'Add a library folder' }).click();
    await page.getByRole('dialog', { name: 'Name this folder' }).getByRole('button', { name: 'Add folder' }).click();
    await expect.soft(toast(page, 'Added Music.')).toBeVisible();
    const root = page.getByRole('listitem').filter({ hasText: '~/Music/Injust' });
    await shot(page, 'library-root-row');
    await menu(page, root.getByRole('button', { name: 'More actions' }), ['Rename…', 'Remove from library…'], 'library-root-menu');
    await dialog(page, /^Rename /, async () => { await root.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Rename…' }).click(); }, 'dialog-rename-root');
    await dialog(page, 'Remove Music from the library?', async () => { await root.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: 'Remove from library…' }).click(); }, 'confirm-remove-root', 'alertdialog');
    await page.getByRole('button', { name: 'Import song folders…' }).click();
    const wizard = page.getByRole('dialog', { name: 'Import song folders' });
    await expect.soft(wizard.getByRole('region', { name: 'New songs' })).toBeVisible();
    await see(page, 'wizard groups', wizard.getByRole('region', { name: 'Versions of another folder' }), wizard.getByRole('region', { name: 'Collections' }), wizard.getByRole('region', { name: 'Skipped' }));
    await shot(page, 'import-wizard-rows');
    await wizard.getByRole('button', { name: /^Import \d+ folders?$/ }).click();
    await expect.soft(wizard).toContainText('Imported. Nothing in your folders was changed.');
    await shot(page, 'import-wizard-report');
    await see(page, 'report actions', wizard.getByRole('button', { name: 'Undo import' }), wizard.getByRole('button', { name: 'Show the new songs' }));
    await wizard.getByRole('button', { name: 'Show the new songs' }).click();
    await expect.soft(page.getByRole('heading', { level: 1, name: 'Songs' })).toBeVisible();
    await shot(page, 'songs-after-import');

    const song = await call(page, 'create-song', { title: 'Missing File Song' });
    await call(page, 'link-files', { target: { type: 'song', id: song.id }, paths: [`${library.music}/Break Me`], kind: null });
    renameSync(library.music, `${library.music} 2026`);
    await windowRefocused(app);
    await expect.soft(page.getByRole('status').filter({ hasText: 'isn’t at' }), 'missing folder banner').toBeVisible();
    await shot(page, 'banner-folder-moved');
    await visit(page, '#/library', 'Library', 'library-folder-missing');
    await see(page, 'locate folder', page.getByRole('button', { name: 'Locate the folder…' }).first());

    await visit(page, '#/settings', 'Settings', 'settings-controls');
    await see(page, 'settings controls', page.getByRole('switch', { name: 'Back up automatically' }), page.getByRole('switch', { name: 'Share tasks with Super Productivity' }), page.getByRole('button', { name: 'Export data…' }), page.getByRole('button', { name: 'Restore from export…' }), page.getByText('Injust Release ', { exact: false }).first());
    await page.getByRole('switch', { name: 'Share tasks with Super Productivity' }).click();
    await expect.soft(page.getByRole('button', { name: 'Save the plugin…' })).toBeVisible();
    await shot(page, 'settings-tasks-on');
    await page.getByRole('switch', { name: 'Share tasks with Super Productivity' }).click();
    await dialog(page, 'Restore from an export?', () => page.getByRole('button', { name: 'Restore from export…' }).click(), 'confirm-restore', 'alertdialog');
});
