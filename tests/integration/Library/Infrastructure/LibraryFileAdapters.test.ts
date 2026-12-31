import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CachedFileProbe, PROBE_TTL_MS } from '../../../../src/main/Library/Infrastructure/Files/CachedFileProbe';
import { NodeFileSystem } from '../../../../src/main/Library/Infrastructure/Files/NodeFileSystem';
import { NodeMediaSource } from '../../../../src/main/Library/Infrastructure/Files/NodeMediaSource';
import { missing } from '../../../support/FileSystemConditions';
import { FrozenClock } from '../../../support/FrozenClock';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { createTempDir, type TempDir } from '../../../support/TempDir';

describe('library file adapters', () => {
    let dir: TempDir;
    let library: LibraryFixture;
    const fileSystem = new NodeFileSystem();

    beforeEach(() => {
        dir = createTempDir();
        library = LibraryFixture.build(dir.join('home'));
    });

    afterEach(() => {
        dir.dispose();
    });

    describe('NodeFileSystem', () => {
        it('canonicalises to the case on disk and to NFC (F5)', async ({ skip }) => {
            skip(...missing.ignoredCase);
            skip(...missing.ignoredUnicodeForm);
            expect(await fileSystem.canonical(dir.join('home', 'MUSIC', 'injust', 'break me'))).toBe(join(library.music, 'Break Me'));
            const nfd = join(library.nextcloud, 'Enregistrements téléphones');
            expect(await fileSystem.canonical(`${nfd}/`)).toBe(join(library.nextcloud, 'Enregistrements téléphones'));
            expect(await fileSystem.canonical(dir.join('home', 'nowhere'))).toBeNull();
        });

        it('lists entries in NFC with their type, and stats paths', async () => {
            const names = (await fileSystem.list(library.nextcloud))?.map((entry) => [entry.name, entry.isDirectory]);
            expect(names).toContainEqual(['Enregistrements téléphones', true]);
            expect(names).toContainEqual(['notes.md', false]);
            expect(await fileSystem.list(join(library.nextcloud, 'notes.md'))).toBeNull();
            expect(await fileSystem.stat(join(library.nextcloud, 'notes.md'))).toMatchObject({ isDirectory: false, sizeBytes: 7 });
            expect(await fileSystem.stat(join(library.nextcloud, 'nope'))).toBeNull();
        });
    });

    describe('CachedFileProbe', () => {
        it('caches facts for 30 seconds and forgets them on clear (F7)', async () => {
            const clock = new FrozenClock();
            const probe = new CachedFileProbe(fileSystem, clock);
            const path = join(library.nextcloud, 'notes.md');
            expect((await probe.facts(path)).exists).toBe(true);
            rmSync(path);
            clock.advance(PROBE_TTL_MS - 1);
            expect((await probe.facts(path)).exists).toBe(true);
            clock.advance(1);
            expect(await probe.facts(path)).toEqual({ exists: false, isDirectory: false, sizeBytes: null, modifiedAt: null });
            writeFileSync(path, 'back');
            expect((await probe.facts(path)).exists).toBe(false);
            probe.clear();
            expect(await probe.facts(path)).toMatchObject({ exists: true, sizeBytes: 4 });
        });

        it('dates a Logic project by its newest ProjectData, else by the package (I4)', async () => {
            const probe = new CachedFileProbe(fileSystem, new FrozenClock());
            expect((await probe.facts(join(library.music, 'Break Me', 'Break Me.logicx'))).modifiedAt?.toString()).toBe(
                '2026-03-11T00:00:00.000Z',
            );
            const bare = join(library.music, 'Bare.logicx');
            mkdirSync(bare);
            library.touch(bare, 30);
            expect((await probe.facts(bare)).modifiedAt?.toString()).toBe('2026-03-31T00:00:00.000Z');
        });

        it('finds the Obsidian vault a file belongs to', async () => {
            const probe = new CachedFileProbe(fileSystem, new FrozenClock());
            expect(await probe.inVault(join(library.nextcloud, 'notes.md'))).toBe(true);
            expect(await probe.inVault(join(library.nextcloud, 'Darkest Memories Release', 'deep.md'))).toBe(true);
            expect(await probe.inVault(join(library.music, 'notes.md'))).toBe(false);
        });
    });

    describe('NodeMediaSource', () => {
        it('opens byte ranges of regular files only', async () => {
            const media = new NodeMediaSource();
            const file = await media.describe(join(library.nextcloud, 'notes.md'));
            expect(file?.size).toBe(7);
            const stream = file?.open(2, 6);
            expect(stream === undefined ? '' : await new Response(stream).text()).toBe('Notes');
            expect(await media.describe(library.nextcloud)).toBeNull();
            expect(await media.describe(join(library.nextcloud, 'nope.wav'))).toBeNull();
        });
    });
});
