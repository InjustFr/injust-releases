import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AudioFixtures } from '../../../support/AudioFixtures';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

describe('locate-missing-file (F8)', () => {
    let app: TestKernel;
    let library: LibraryFixture;
    let song: string;

    const linkId = async (path: string): Promise<string> => {
        const report = await app.data('link-files', { target: { type: 'song', id: song }, paths: [path], kind: null });
        const id = report.linked[0]?.id;
        if (id === undefined) {
            throw new Error(`Not linked: ${path}`);
        }
        return id;
    };

    beforeEach(async () => {
        app = TestKernel.boot();
        library = LibraryFixture.build(app.dir.join('home'));
        song = await new Studio(app).createSong('Break Me');
        await app.data('add-library-root', { path: library.music, name: 'Music' });
    });

    afterEach(() => {
        app.close();
    });

    it('finds files with the same name under the root, ignoring case and normalisation', async () => {
        const old = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
        const id = await linkId(old);
        const moved = join(library.music, 'Archive', 'Old bounces');
        mkdirSync(moved, { recursive: true });
        renameSync(old, join(moved, 'break me - MIX 3.wav'));
        AudioFixtures.silentWav(join(library.music, '.Trash', 'Break Me - Mix 3.wav'));
        app.kernel.probe.clear();

        const view = await app.data('locate-missing-file', { linkId: id });

        expect(view.link).toMatchObject({ id, missing: true });
        expect(view.candidates).toEqual([
            {
                path: join(moved, 'break me - MIX 3.wav'),
                displayPath: '~/Music/Injust/Archive/Old bounces/break me - MIX 3.wav',
                sizeBytes: 176_444,
                modifiedAt: '2026-03-09T00:00:00.000Z',
            },
        ]);
        expect(view.truncated).toBe(false);
        expect((await app.data('relink-file', { linkId: id, path: view.candidates[0]?.path })).missing).toBe(false);
    });

    it('finds a missing Logic project by name without entering packages', async () => {
        const project = join(library.music, 'She needs help', 'She needs help.logicx');
        const id = await linkId(project);
        mkdirSync(join(library.music, 'Archive'), { recursive: true });
        renameSync(project, join(library.music, 'Archive', 'She needs help.logicx'));
        mkdirSync(join(library.music, 'Break Me', 'Break Me.logicx', 'She needs help.logicx'), { recursive: true });
        app.kernel.probe.clear();

        const view = await app.data('locate-missing-file', { linkId: id });

        expect(view.candidates.map((candidate) => candidate.path)).toEqual([join(library.music, 'Archive', 'She needs help.logicx')]);
    });

    it('searches the nearest existing folder of a link outside every root, and skips the backup folder', async () => {
        await app.data('remove-library-root', { id: (await app.data('show-library', {})).roots[0]?.id });
        const preferences = app.kernel.preferences.get();
        preferences.backUpInto(library.backup);
        app.kernel.preferences.save(preferences);
        const old = join(library.nextcloud, 'Darkest Memories Release', 'Darkest Memories - Mastering09.wav');
        AudioFixtures.silentWav(old);
        const id = await linkId(old);
        rmSync(join(library.nextcloud, 'Darkest Memories Release'), { recursive: true });
        AudioFixtures.silentWav(join(library.nextcloud, 'Masters', 'Darkest Memories - Mastering09.wav'));
        app.kernel.probe.clear();

        const view = await app.data('locate-missing-file', { linkId: id });

        expect(view.candidates.map((candidate) => candidate.path)).toEqual([
            join(library.nextcloud, 'Masters', 'Darkest Memories - Mastering09.wav'),
        ]);
    });

    it('returns at most 20 candidates and says when there were more', async () => {
        const old = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
        const id = await linkId(old);
        rmSync(old);
        for (let index = 0; index < 25; index += 1) {
            AudioFixtures.text(join(library.music, 'Copies', `Copy ${String(index).padStart(2, '0')}`, 'Break Me - Mix 3.wav'), 'copy');
        }
        app.kernel.probe.clear();

        const view = await app.data('locate-missing-file', { linkId: id });

        expect(view.candidates).toHaveLength(20);
        expect(view.truncated).toBe(true);
        expect(await app.invoke('locate-missing-file', { linkId: '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F' })).toMatchObject({
            error: { type: 'shared.not_found.file' },
        });
    });
});
