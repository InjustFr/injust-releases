import { mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { AudioFixtures } from '../support/AudioFixtures';
import { LibraryFixture } from '../support/LibraryFixture';
import { expect, test } from './support/app';
import { call, windowRefocused } from './support/helpers';

test('a whole session of import, links, playback, compare, locate and suggestions leaves every library file untouched (F1)', async ({
    app,
    page,
    sandbox,
}) => {
    const library = LibraryFixture.build(sandbox.home);
    const untouched = library.fingerprints();
    expect(untouched.size).toBeGreaterThan(10);

    await call(page, 'add-library-root', { path: library.music, name: 'Music' });
    const nextcloud = (await call(page, 'add-library-root', { path: library.nextcloud, name: 'Nextcloud' })).roots.find(
        (root) => root.name === 'Nextcloud',
    );
    const preview = await call(page, 'preview-song-folder-import', { folder: library.music });
    const names = preview.candidates.filter((candidate) => candidate.selectedByDefault).map((candidate) => candidate.name);
    await call(page, 'import-song-folders', { folder: library.music, names });
    const breakMe = (await call(page, 'list-songs', {})).songs.find((song) => song.title === 'Break Me')?.id ?? '';
    const master = await call(page, 'link-files', {
        target: { type: 'song', id: breakMe },
        paths: [join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav')],
        kind: null,
    });
    await call(page, 'choose-final-master', { songId: breakMe, linkId: master.linked[0]?.id ?? null });

    await call(page, 'create-release', { title: 'Darkest Memories', type: 'single', releaseOn: '2023-05-12', tone: null });
    const suggestions = await call(page, 'scan-link-suggestions', { rootId: nextcloud?.id ?? '' });
    expect(suggestions.suggestions.length).toBeGreaterThan(0);
    await call(page, 'accept-link-suggestions', {
        items: suggestions.suggestions.slice(0, 2).map((suggestion) => ({
            path: suggestion.path,
            kind: suggestion.kind,
            version: suggestion.version,
            target: { type: suggestion.target.type, id: suggestion.target.id },
        })),
    });

    const elsewhere = join(sandbox.root, 'Elsewhere');
    const take = AudioFixtures.silentWav(join(elsewhere, 'Take 1.wav'));
    const outside = await call(page, 'link-files', { target: { type: 'song', id: breakMe }, paths: [take], kind: null });
    mkdirSync(join(elsewhere, 'Moved'));
    renameSync(take, join(elsewhere, 'Moved', 'Take 1.wav'));
    await windowRefocused(app);
    const located = await call(page, 'locate-missing-file', { linkId: outside.linked[0]?.id ?? '' });
    expect(located.candidates.map((candidate) => candidate.path)).toEqual([join(elsewhere, 'Moved', 'Take 1.wav')]);
    await call(page, 'relink-file', { linkId: outside.linked[0]?.id ?? '', path: located.candidates[0]?.path ?? '' });

    await page.evaluate((target) => {
        window.location.hash = target;
    }, `#/songs/${breakMe}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Break Me' })).toBeVisible();
    const masters = page.getByRole('region', { name: 'Masters' });
    await masters.getByRole('button', { name: 'Play Master 2' }).click();
    await masters.getByRole('button', { name: 'Compare with mix' }).click();
    await expect(page.getByTestId('player').getByRole('group', { name: 'Compare A and B' })).toBeVisible();
    await page.getByTestId('player').getByRole('switch').click();
    await expect(page.getByTestId('player').getByRole('status')).toBeVisible();

    expect(library.fingerprints()).toEqual(untouched);
});
