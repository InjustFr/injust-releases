import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotFound } from '../../../src/main/Domain/Shared/Exception/NotFound';
import { newId, type Id } from '../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../src/main/Domain/Shared/Instant';
import { Isrc } from '../../../src/main/Domain/Studio/Isrc';
import { MusicalKey } from '../../../src/main/Domain/Studio/MusicalKey';
import type { Song } from '../../../src/main/Domain/Studio/Song';
import { SongTraits } from '../../../src/main/Domain/Studio/SongTraits';
import { Migrator } from '../../../src/main/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from '../../../src/main/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteDatabase } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteSongLinks } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteSongLinks';
import { SqliteSongReleases } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteSongReleases';
import { SqliteSongRepository } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { SqliteSongTracklists } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteSongTracklists';
import { SqliteTransaction } from '../../../src/main/Infrastructure/Persistence/Sqlite/SqliteTransaction';
import { CatalogRows } from '../../support/CatalogRows';
import { FrozenClock } from '../../support/FrozenClock';
import { LATER, NOW, idOfStage, newSong, setStage } from '../../support/SongFixtures';
import { createTempDir, type TempDir } from '../../support/TempDir';

describe('Studio persistence', () => {
    let dir: TempDir;
    let database: SqliteDatabase;
    let songs: SqliteSongRepository;
    let rows: CatalogRows;

    beforeEach(() => {
        dir = createTempDir();
        database = SqliteDatabase.open(dir.join('injust-releases.sqlite'));
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS);
        songs = new SqliteSongRepository(database);
        rows = new CatalogRows(database);
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    const fullSong = (): Song => {
        const song = newSong();
        songs.add(song);
        const master = rows.link({
            kind: 'master',
            target: { type: 'song', id: song.id() },
            path: '/Nextcloud/Injust/SNH - Mastering03.wav',
        });
        song.characterize(SongTraits.of({ bpm: 142.5, key: MusicalKey.of('C#:minor'), tuning: 'Drop C', durationSeconds: 252 }), LATER);
        song.assignIsrc(Isrc.of('FRX202612345'), LATER);
        song.describe('Try it a tone up.', LATER);
        song.chooseFinalMaster(
            { id: () => master as Id<'FileLink'>, kind: () => 'master', target: () => ({ type: 'song', id: song.id() }) },
            LATER,
        );
        song.shelve(LATER);
        setStage(song, 'vocal_melody', 'done');
        setStage(song, 'lyrics', 'in_progress', LATER);
        song.renameStage(idOfStage(song, 'mixing'), 'Mix in Logic', LATER);
        song.describeStage(idOfStage(song, 'mastering'), 'Ask for 24-bit WAV.', LATER);
        song.addStage(newId<'Stage'>(), 'Re-amp', 7, LATER);
        song.removeStage(idOfStage(song, 'editing'), LATER);
        return song;
    };

    it('round-trips a new song and its 13 stages', () => {
        const song = newSong();
        songs.add(song);
        expect(songs.get(song.id()).toState()).toEqual(song.toState());
    });

    it('round-trips every field after changes, including custom, renamed and removed stages', () => {
        const song = fullSong();
        songs.save(song);
        const loaded = songs.get(song.id());
        expect(loaded.toState()).toEqual(song.toState());
        expect(loaded.stages()).toHaveLength(13);
        expect(database.get<{ count: number }>('SELECT count(*) AS count FROM stages')?.count).toBe(13);
    });

    it('persists a new stage order', () => {
        const song = newSong();
        songs.add(song);
        const reversed = song
            .stages()
            .map((stage) => stage.id())
            .reverse();
        song.reorderStages(reversed, LATER);
        songs.save(song);
        expect(
            songs
                .get(song.id())
                .stages()
                .map((stage) => stage.id()),
        ).toEqual(reversed);
    });

    it('finds songs by stage, by id list, by ISRC, and all of them with their stages', () => {
        const first = newSong('Break Me');
        const second = fullSong();
        songs.add(first);
        songs.save(second);
        expect(songs.getByStage(idOfStage(second, 'mastering')).id()).toBe(second.id());
        expect(songs.getMany([second.id(), first.id()]).map((song) => song.id())).toEqual([second.id(), first.id()]);
        expect(songs.byIsrc(Isrc.of('FR-X20-26-12345'))?.id()).toBe(second.id());
        expect(songs.byIsrc(Isrc.of('FRX202600000'))).toBeNull();
        expect(songs.all().map((song) => song.toState())).toEqual([first.toState(), second.toState()]);
    });

    it('reports a missing song or stage', () => {
        expect(() => songs.get(newId<'Song'>())).toThrow(NotFound);
        expect(() => songs.getByStage(newId<'Stage'>())).toThrow(NotFound);
        expect(() => {
            songs.save(newSong());
        }).toThrow(NotFound);
    });

    it('refuses two songs with the same ISRC (unique index songs_isrc)', () => {
        const first = newSong('Break Me');
        const second = newSong();
        first.assignIsrc(Isrc.of('FRX202612345'), NOW);
        second.assignIsrc(Isrc.of('FRX202612345'), NOW);
        songs.add(first);
        expect(() => {
            songs.add(second);
        }).toThrow(/UNIQUE/);
    });

    it('cascades stages, links and tracks when a song is removed, and never touches the releases', () => {
        const song = newSong();
        songs.add(song);
        const ep = rows.release({ title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17' });
        rows.tracks(ep, [song.id()]);
        rows.link({ kind: 'mix', target: { type: 'stage', id: idOfStage(song, 'mixing') }, path: '/Music/Injust/SNH Mix 3.wav' });
        rows.link({ kind: 'folder', target: { type: 'song', id: song.id() }, path: '/Music/Injust/She Needs Help' });
        songs.remove(song);
        for (const table of ['songs', 'stages', 'tracks', 'file_links'] as const) {
            expect(rows.count(table), table).toBe(0);
        }
        expect(rows.count('releases')).toBe(1);
    });

    it('rolls a failed transaction back', () => {
        const transaction = new SqliteTransaction(database);
        const song = newSong();
        expect(() =>
            transaction.run(() => {
                songs.add(song);
                throw new Error('boom');
            }),
        ).toThrow('boom');
        expect(rows.count('songs')).toBe(0);
        expect(rows.count('stages')).toBe(0);
    });

    it('reads the releases of each song, scheduled ones first', () => {
        const song = newSong();
        songs.add(song);
        const later = rows.release({ title: 'Later', type: 'album', releaseOn: null });
        const ep = rows.release({ title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17' });
        const single = rows.release({ title: 'She Needs Help', type: 'single', releaseOn: '2027-07-30', parentId: ep });
        rows.tracks(later, [song.id()]);
        rows.tracks(ep, [song.id()]);
        rows.tracks(single, [song.id()]);
        const releases = new SqliteSongReleases(database);
        expect(releases.of(song.id()).map((release) => [release.title, release.type, release.releaseOn?.toString() ?? null])).toEqual([
            ['She Needs Help', 'single', '2027-07-30'],
            ['Untitled EP', 'ep', '2027-09-17'],
            ['Later', 'album', null],
        ]);
        expect(
            releases
                .bySong()
                .get(song.id())
                ?.map((release) => release.id),
        ).toEqual([single, ep, later]);
        expect(releases.of(newId<'Song'>())).toEqual([]);
    });

    it('removes a song from every tracklist and renumbers the rest', () => {
        const [a, b, c] = [newSong('A'), newSong('B'), newSong('C')];
        for (const song of [a, b, c]) {
            songs.add(song);
        }
        const album = rows.release({ title: 'Album', type: 'album', releaseOn: null });
        const single = rows.release({ title: 'B', type: 'single', releaseOn: null });
        rows.tracks(album, [a.id(), b.id(), c.id()]);
        rows.tracks(single, [b.id()]);
        new SqliteSongTracklists(database).removeEverywhere(b.id(), Instant.of('2026-10-09T08:00:00Z'));
        expect(rows.tracklist(album)).toEqual([
            { songId: a.id(), position: 1 },
            { songId: c.id(), position: 2 },
        ]);
        expect(rows.tracklist(single)).toEqual([]);
        expect(rows.releaseFacts(album)?.updatedAt).toBe('2026-10-09T08:00:00.000Z');
    });

    it('reads a link target and moves stage links to the song', () => {
        const song = newSong();
        songs.add(song);
        const mixing = idOfStage(song, 'mixing');
        const link = rows.link({ kind: 'mix', target: { type: 'stage', id: mixing }, path: '/Music/Injust/SNH Mix 3.wav' });
        const links = new SqliteSongLinks(database);
        const facts = links.get(link as Id<'FileLink'>);
        expect([facts.id(), facts.kind(), facts.target()]).toEqual([link, 'mix', { type: 'stage', id: mixing }]);
        links.moveToSong(mixing, song.id());
        expect(links.get(link as Id<'FileLink'>).target()).toEqual({ type: 'song', id: song.id() });
        expect(() => links.get(newId<'FileLink'>())).toThrow(NotFound);
    });
});
