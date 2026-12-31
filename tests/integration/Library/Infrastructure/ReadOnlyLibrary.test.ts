import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MediaRequest } from '../../../../src/main/Shared/Presentation/Protocol/MediaRequest';
import { AudioFixtures } from '../../../support/AudioFixtures';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

describe('the library stays read-only (F1, §5.9)', () => {
    let app: TestKernel;
    let library: LibraryFixture;

    beforeEach(() => {
        app = TestKernel.boot({ schemes: ['obsidian'] });
        library = LibraryFixture.build(app.dir.join('home'));
    });

    afterEach(() => {
        app.close();
    });

    it('leaves every file byte-identical with its date after every library use case', async () => {
        const studio = new Studio(app);
        const song = await studio.createSong('Break Me');
        const release = await studio.createRelease('Darkest Memories', 'single', '2026-11-27');
        await studio.createSong('Darkest Memories');
        const extra = AudioFixtures.silentWav(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 4.wav'));
        const lost = (await app.data('link-files', { target: { type: 'song', id: song }, paths: [extra], kind: null })).linked[0]?.id ?? '';
        rmSync(extra);
        const before = library.fingerprints();
        expect(before.size).toBeGreaterThan(20);

        const music = (await app.data('add-library-root', { path: library.music, name: 'Music' })).roots[0]?.id ?? '';
        const nextcloud = (await app.data('add-library-root', { path: library.nextcloud, name: 'Nextcloud' })).roots[1]?.id ?? '';
        const preview = await app.data('preview-song-folder-import', { folder: library.music });
        await app.data('import-song-folders', { folder: library.music, names: preview.candidates.map((candidate) => candidate.name) });
        const report = await app.data('link-files', {
            target: { type: 'song', id: song },
            paths: [
                join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'),
                join(library.music, 'Break Me', 'Audio Files', 'Guitar take#01.aif'),
                join(library.music, 'Break Me', 'Break Me.logicx'),
                join(library.nextcloud, 'notes.md'),
            ],
            kind: null,
        });
        const assets = await app.data('link-files', {
            target: { type: 'release', id: release },
            paths: [
                join(library.nextcloud, 'Darkest Memories Release', 'photo.png'),
                join(library.nextcloud, 'Tool.app'),
                join(library.nextcloud, 'run.command'),
            ],
            kind: null,
        });
        const suggestions = await app.data('scan-link-suggestions', { rootId: nextcloud });
        await app.data('accept-link-suggestions', {
            items: suggestions.suggestions.map((suggestion) => ({
                path: suggestion.path,
                kind: suggestion.kind,
                version: suggestion.version,
                target: { type: suggestion.target.type, id: suggestion.target.id },
            })),
        });
        app.kernel.probe.clear();
        await app.data('locate-missing-file', { linkId: lost });
        for (const file of [...report.linked, ...assets.linked]) {
            const url = `injust-media://link/${file.id}`;
            for (const range of [null, 'bytes=0-', 'bytes=10-99', 'bytes=-16']) {
                const response = await MediaRequest.respond(
                    { url, method: 'GET', range, origin: null },
                    app.kernel.handlers.openLinkedMedia,
                );
                await response.arrayBuffer();
            }
            await app.invoke('open-linked-file', { linkId: file.id });
            await app.invoke('reveal-linked-file', { linkId: file.id });
            await app.invoke('edit-file-link', { linkId: file.id, label: 'Renamed in the app', kind: file.kind, version: null });
        }
        const first = report.linked[0];
        await app.data('relink-file', { linkId: first?.id, path: join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav') });
        await app.data('show-library', {});
        await app.data('show-song', { id: song });
        await app.data('show-release', { id: release });
        await app.data('move-library-root', { id: music, path: library.music });
        for (const file of report.linked) {
            await app.data('unlink-file', { linkId: file.id });
        }
        await app.data('delete-song', { id: song });
        await app.data('delete-release', { id: release });
        await app.data('remove-library-root', { id: music });
        await app.data('remove-library-root', { id: nextcloud });

        expect(app.native.shell.opened.length).toBeGreaterThan(0);
        expect(library.fingerprints()).toEqual(before);
    });
});
