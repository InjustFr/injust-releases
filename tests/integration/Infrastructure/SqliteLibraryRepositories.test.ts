import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileLink } from '../../../src/main/Domain/Library/FileLink';
import { FileKind } from '../../../src/main/Domain/Library/FileKind';
import { LibraryRoot } from '../../../src/main/Domain/Library/LibraryRoot';
import { LinkLocation } from '../../../src/main/Domain/Library/LinkLocation';
import { LinkTargetType } from '../../../src/main/Domain/Library/LinkTarget';
import { NotFound } from '../../../src/main/Domain/Shared/Exception/NotFound';
import { newId } from '../../../src/main/Domain/Shared/Id';
import { Migrator } from '../../../src/main/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from '../../../src/main/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteDatabase } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteFileLinkRepository } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteFileLinkRepository';
import { SqliteLibraryRootRepository } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteLibraryRootRepository';
import { SqliteSongRepository } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { FrozenClock } from '../../support/FrozenClock';
import { NOW, newSong } from '../../support/SongFixtures';
import { createTempDir, type TempDir } from '../../support/TempDir';

describe('Library persistence', () => {
    let dir: TempDir;
    let database: SqliteDatabase;
    let roots: SqliteLibraryRootRepository;
    let links: SqliteFileLinkRepository;

    beforeEach(() => {
        dir = createTempDir();
        database = SqliteDatabase.open(dir.join('injust-releases.sqlite'));
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS);
        roots = new SqliteLibraryRootRepository(database);
        links = new SqliteFileLinkRepository(database);
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    it('round-trips roots and rooted and absolute links', () => {
        const song = newSong();
        new SqliteSongRepository(database).add(song);
        const music = LibraryRoot.create(newId(), 'Music', '/Users/louis/Music/Injust', 0, NOW);
        roots.add(music);
        const target = { type: LinkTargetType.Song, id: song.id() };
        const rooted = FileLink.create(
            newId(),
            LinkLocation.in(music, '/Users/louis/Music/Injust/A.wav'),
            false,
            FileKind.Mix,
            target,
            2,
            NOW,
        );
        const absolute = FileLink.create(newId(), LinkLocation.absolute('/Volumes/Drive/B.wav'), false, FileKind.Master, target, null, NOW);
        rooted.relabel('Loud');
        links.add(rooted);
        links.add(absolute);

        expect(roots.get(music.id()).toState()).toEqual(music.toState());
        expect(links.get(rooted.id()).toState()).toEqual(rooted.toState());
        expect(links.get(absolute.id()).toState()).toEqual(absolute.toState());
        expect(links.underRoot(music.id()).map((link) => link.id())).toEqual([rooted.id()]);
        expect(links.withoutRoot().map((link) => link.id())).toEqual([absolute.id()]);
        expect(links.atLocation(rooted.location()).map((link) => link.id())).toEqual([rooted.id()]);
        expect(
            links
                .ofSong(song.id())
                .map((link) => link.id())
                .sort(),
        ).toEqual([rooted.id(), absolute.id()].sort());
        expect(links.ofTarget(target)).toHaveLength(2);

        music.rename('Studio');
        music.moveTo('/Volumes/Studio');
        roots.save(music);
        absolute.rebase(null, '/Volumes/Drive/C.wav');
        links.save(absolute);
        expect(roots.all().map((root) => [root.name(), root.path()])).toEqual([['Studio', '/Volumes/Studio']]);
        expect(links.get(absolute.id()).location()).toEqual({ kind: 'absolute', absolutePath: '/Volumes/Drive/C.wav' });
    });

    it('keeps a root that still has links, and refuses the same location twice on one target', () => {
        const song = newSong();
        new SqliteSongRepository(database).add(song);
        const music = LibraryRoot.create(newId(), 'Music', '/Users/louis/Music/Injust', 0, NOW);
        roots.add(music);
        const target = { type: LinkTargetType.Song, id: song.id() };
        const location = LinkLocation.in(music, '/Users/louis/Music/Injust/A.wav');
        links.add(FileLink.create(newId(), location, false, FileKind.Mix, target, null, NOW));
        expect(() => {
            links.add(FileLink.create(newId(), location, false, FileKind.Mix, target, null, NOW));
        }).toThrow();
        expect(() => {
            roots.remove(music);
        }).toThrow();
    });

    it('throws NotFound for unknown ids', () => {
        expect(() => roots.get(newId())).toThrow(NotFound);
        expect(() => links.get(newId())).toThrow(NotFound);
        const music = LibraryRoot.create(newId(), 'Music', '/a', 0, NOW);
        expect(() => {
            roots.save(music);
        }).toThrow(NotFound);
    });
});
