import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

describe('Link suggestions', () => {
    let app: TestKernel;
    let studio: Studio;
    let library: LibraryFixture;
    let rootId: string;

    beforeEach(async () => {
        app = TestKernel.boot();
        studio = new Studio(app);
        library = LibraryFixture.build(app.dir.join('home'));
        const preferences = app.kernel.preferences.get();
        preferences.backUpInto(library.backup);
        app.kernel.preferences.save(preferences);
        rootId = (await app.data('add-library-root', { path: library.nextcloud, name: 'Nextcloud' })).roots[0]?.id ?? '';
    });

    afterEach(() => {
        app.close();
    });

    it('proposes the release folder, its images and masters, skipping the backup folder (I7)', async () => {
        const release = await studio.createRelease('Darkest Memories', 'single', '2026-11-27');
        const darkest = await studio.createSong('Darkest Memories');
        const breakMe = await studio.createSong('Break Me');

        const view = await app.data('scan-link-suggestions', { rootId });

        expect(view.root).toMatchObject({ name: 'Nextcloud', exists: true, linkCount: 0 });
        expect(view.truncated).toBe(false);
        expect(
            view.suggestions.map((suggestion) => [
                suggestion.displayPath,
                suggestion.kind,
                suggestion.version,
                suggestion.target.title,
                suggestion.reason,
            ]),
        ).toEqual([
            ['~/Nextcloud/Injust/Darkest Memories Release', 'folder', null, 'Darkest Memories', 'release_folder'],
            [
                '~/Nextcloud/Injust/Darkest Memories Release/Artwork Darkest Memories v2.png',
                'artwork',
                null,
                'Darkest Memories',
                'artwork_name',
            ],
            ['~/Nextcloud/Injust/Darkest Memories Release/photo.png', 'visual', null, 'Darkest Memories', 'image_in_release_folder'],
            ['~/Nextcloud/Injust/wetransfer_break-me_master02/Break me_Master02.wav', 'master', 2, 'Break Me', 'master_name'],
            [
                '~/Nextcloud/Injust/Darkest Memories Release/Darkest Memories - Mastering03.wav',
                'master',
                3,
                'Darkest Memories',
                'master_name',
            ],
        ]);
        expect(view.suggestions.map((suggestion) => suggestion.target.id)).toEqual([release, release, release, breakMe, darkest]);
    });

    it('links the chosen suggestions, then proposes them no more (I8)', async () => {
        const release = await studio.createRelease('Darkest Memories', 'single', '2026-11-27');
        const darkest = await studio.createSong('Darkest Memories');
        const view = await app.data('scan-link-suggestions', { rootId });
        const chosen = view.suggestions.filter((suggestion) => suggestion.reason !== 'image_in_release_folder');

        const report = await app.data('accept-link-suggestions', {
            items: chosen.map((suggestion) => ({
                path: suggestion.path,
                kind: suggestion.kind,
                version: suggestion.version,
                target: { type: suggestion.target.type, id: suggestion.target.id },
            })),
        });

        expect(report.skipped).toEqual([]);
        expect(report.linked.map((file) => [file.name, file.kind, file.version])).toEqual([
            ['Darkest Memories Release', 'folder', null],
            ['Artwork Darkest Memories v2.png', 'artwork', null],
            ['Darkest Memories - Mastering03.wav', 'master', 3],
        ]);
        expect((await studio.song(darkest)).masters.map((master) => [master.name, master.final])).toEqual([
            ['Darkest Memories - Mastering03.wav', false],
        ]);
        expect((await studio.release(release)).files.map((file) => file.kind)).toEqual(['folder', 'artwork']);
        const again = await app.data('scan-link-suggestions', { rootId });
        expect(again.suggestions.map((suggestion) => suggestion.reason)).toEqual(['image_in_release_folder']);
        expect(again.root.linkCount).toBe(3);
    });

    it('checks the suggestions again when they are accepted', async () => {
        const release = await studio.createRelease('Darkest Memories', 'single');
        const path = `${library.nextcloud}/Darkest Memories Release/Darkest Memories - Mastering03.wav`;
        expect(
            await app.invoke('accept-link-suggestions', {
                items: [{ path, kind: 'master', version: 3, target: { type: 'release', id: release } }],
            }),
        ).toMatchObject({ error: { type: 'file.kind_not_allowed' } });
        expect(
            await app.invoke('accept-link-suggestions', {
                items: [{ path, kind: 'master', version: 3, target: { type: 'plan_step', id: release } }],
            }),
        ).toMatchObject({ error: { type: 'validation', violations: [{ path: 'items.0.target.type', key: 'invalid_choice' }] } });
        expect(await app.invoke('scan-link-suggestions', { rootId: '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F' })).toMatchObject({
            error: { type: 'shared.not_found.root' },
        });
    });
});
