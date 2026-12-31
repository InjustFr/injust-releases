import { writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReleaseLaunch } from '../../../../src/main/Planning/Domain/ReleaseLaunch';
import { Upc } from '../../../../src/main/Catalog/Domain/Upc';
import { FileType } from '../../../../src/main/Library/Domain/FileType';
import { PlanTemplates } from '../../../../src/main/Planning/Domain/Template/PlanTemplates';
import { NotFound } from '../../../../src/main/Shared/Domain/Exception/NotFound';
import { newId, type Id } from '../../../../src/main/Shared/Domain/Id';
import { LinkReader } from '../../../../src/main/Library/Application/LinkReader';
import { CachedFileProbe } from '../../../../src/main/Library/Infrastructure/Files/CachedFileProbe';
import { NodeFileSystem } from '../../../../src/main/Library/Infrastructure/Files/NodeFileSystem';
import { Migrator } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqlitePostRepository } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqlitePostRepository';
import { SqliteContributorRepository } from '../../../../src/main/Credits/Infrastructure/Persistence/Sqlite/SqliteContributorRepository';
import { SqliteSongCreditsRepository } from '../../../../src/main/Credits/Infrastructure/Persistence/Sqlite/SqliteSongCreditsRepository';
import { SqlitePreferencesRepository } from '../../../../src/main/Preferences/Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteSongPromotionRepository } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqliteSongPromotionRepository';
import { SqliteClipRepository } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqliteClipRepository';
import { SqliteShootRepository } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqliteShootRepository';
import { SqliteSeriesRepository } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqliteSeriesRepository';
import { SqliteCatalogReader } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SqliteCatalogReader';
import { SqliteDatabase } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteFileLinkRepository } from '../../../../src/main/Library/Infrastructure/Persistence/Sqlite/SqliteFileLinkRepository';
import { SqliteLibraryRootRepository } from '../../../../src/main/Library/Infrastructure/Persistence/Sqlite/SqliteLibraryRootRepository';
import { SqliteLinkPaths } from '../../../../src/main/Library/Infrastructure/Persistence/Sqlite/SqliteLinkPaths';
import { SqlitePlanRepository } from '../../../../src/main/Planning/Infrastructure/Persistence/Sqlite/SqlitePlanRepository';
import { SqliteReleaseLinks } from '../../../../src/main/Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseLinks';
import { SqliteReleaseRepository } from '../../../../src/main/Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseRepository';
import { SqliteSongRepository } from '../../../../src/main/Studio/Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { CatalogRows } from '../../../support/CatalogRows';
import { FrozenClock } from '../../../support/FrozenClock';
import { TODAY, day, newRelease, planOf, singleOf, withStep } from '../../../support/ReleaseFixtures';
import { LATER, NOW, newSong } from '../../../support/SongFixtures';
import { createTempDir, type TempDir } from '../../../support/TempDir';

describe('Catalog persistence', () => {
    let dir: TempDir;
    let database: SqliteDatabase;
    let releases: SqliteReleaseRepository;
    let plans: SqlitePlanRepository;
    let songs: SqliteSongRepository;
    let rows: CatalogRows;

    beforeEach(() => {
        dir = createTempDir();
        database = SqliteDatabase.open(dir.join('injust-releases.sqlite'));
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS);
        releases = new SqliteReleaseRepository(database);
        plans = new SqlitePlanRepository(database);
        songs = new SqliteSongRepository(database);
        rows = new CatalogRows(database);
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    const stored = (title: string) => {
        const song = newSong(title);
        songs.add(song);
        return song;
    };

    describe('releases', () => {
        it('round-trips a release with every field and its tracklist', () => {
            const [a, b] = [stored('Break Me'), stored('She Needs Help')];
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            releases.add(ep);
            ep.addTrack(a, NOW);
            ep.addTrack(b, LATER);
            ep.tag(Upc.of('123456789012'), LATER);
            ep.describe('Ask about vinyl later.', LATER);
            const cover = rows.link({ kind: 'artwork', target: { type: 'release', id: ep.id() }, path: '/Nextcloud/cover.png' });
            ep.chooseCover(
                {
                    id: () => cover as Id<'FileLink'>,
                    kind: () => 'artwork',
                    target: () => ({ type: 'release', id: ep.id() }),
                    fileType: () => FileType.Image,
                },
                LATER,
            );
            releases.save(ep);
            expect(releases.get(ep.id()).toState()).toEqual(ep.toState());
            const single = singleOf(ep, 'She Needs Help', '2026-10-01');
            single.addTrack(b, NOW);
            single.celebrate(TODAY, LATER);
            releases.add(single);
            expect(releases.get(single.id()).toState()).toEqual(single.toState());
        });

        it('saves a new track order and removed tracks', () => {
            const [a, b, c] = [stored('A'), stored('B'), stored('C')];
            const ep = newRelease('Untitled EP', 'ep');
            for (const song of [a, b, c]) {
                ep.addTrack(song, NOW);
            }
            releases.add(ep);
            ep.reorderTracks([c.id(), a.id(), b.id()], LATER);
            ep.removeTrack(a, LATER);
            releases.save(ep);
            expect(rows.tracklist(ep.id())).toEqual([
                { songId: c.id(), position: 1 },
                { songId: b.id(), position: 2 },
            ]);
            expect(releases.get(ep.id()).toState()).toEqual(ep.toState());
        });

        it('finds children, the releases of a song (scheduled first), by UPC, and counts them', () => {
            const song = stored('She Needs Help');
            const later = newRelease('Later', 'album');
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const single = singleOf(ep, 'She Needs Help', '2027-07-30');
            for (const release of [later, ep, single]) {
                release.addTrack(song, NOW);
                releases.add(release);
            }
            ep.tag(Upc.of('1234567890123'), LATER);
            releases.save(ep);
            expect(releases.containing(song.id()).map((release) => release.title())).toEqual(['She Needs Help', 'Untitled EP', 'Later']);
            expect(releases.childrenOf(ep.id()).map((release) => release.id())).toEqual([single.id()]);
            expect(releases.byUpc(Upc.of('1234567890123'))?.id()).toBe(ep.id());
            expect(releases.byUpc(Upc.of('123456789012'))).toBeNull();
            expect(releases.all().map((release) => release.title())).toEqual(['She Needs Help', 'Untitled EP', 'Later']);
            expect(releases.count()).toBe(3);
            expect(releases.containing(newId<'Song'>())).toEqual([]);
        });

        it('reports a missing release', () => {
            expect(() => releases.get(newId<'Release'>())).toThrow(NotFound);
            expect(() => {
                releases.save(newRelease('Ghost', 'ep'));
            }).toThrow(NotFound);
        });

        it('refuses two releases with the same UPC (unique index releases_upc)', () => {
            const [first, second] = [newRelease('A', 'ep'), newRelease('B', 'ep')];
            for (const release of [first, second]) {
                release.tag(Upc.of('123456789012'), NOW);
            }
            releases.add(first);
            expect(() => {
                releases.add(second);
            }).toThrow(/UNIQUE/);
        });

        it('cascades the tracklist, plan and links of a deleted release, detaches its singles and keeps the songs', () => {
            const song = stored('She Needs Help');
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            ep.addTrack(song, NOW);
            releases.add(ep);
            plans.save(planOf(ep));
            const single = singleOf(ep, 'She Needs Help', '2027-07-30');
            releases.add(single);
            rows.link({ kind: 'folder', target: { type: 'release', id: ep.id() }, path: '/Nextcloud/Injust/Untitled EP Release' });
            releases.remove(ep);
            expect([rows.count('tracks'), rows.count('plan_steps'), rows.count('file_links'), rows.count('songs')]).toEqual([0, 0, 0, 1]);
            expect(releases.get(single.id()).parentId()).toBeNull();
        });
    });

    describe('plans', () => {
        it('round-trips a generated plan, reads an empty one, and finds a plan by step', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            releases.add(ep);
            const plan = withStep(withStep(planOf(ep), 'photo_shoot', { pinnedOn: day('2027-06-20'), moved: true }), 'spotify_pitch', {
                status: 'done',
                completedAt: LATER,
                notes: 'Pitched She Needs Help.',
                title: 'Pitch',
            });
            plans.save(plan);
            expect(plans.of(ep.id()).toState()).toEqual(plan.toState());
            const step = plan.steps()[3];
            expect(step === undefined ? null : plans.getByStep(step.id()).releaseId()).toBe(ep.id());
            expect(() => plans.getByStep(newId<'PlanStep'>())).toThrow(NotFound);
            const other = newRelease('Back catalogue', 'single', '2023-05-12');
            releases.add(other);
            expect(plans.of(other.id()).steps()).toEqual([]);
            expect(plans.all().map((candidate) => [candidate.releaseId(), candidate.steps().length])).toEqual([[ep.id(), 31]]);
        });

        it('deletes the steps a reconcile removed', () => {
            const album = newRelease('Darkest Memories', 'album');
            releases.add(album);
            const plan = ReleaseLaunch.start(album, PlanTemplates.for('album'), TODAY, NOW);
            plans.save(plan);
            plan.reconcile(PlanTemplates.for('single'), LATER);
            plans.save(plan);
            expect(rows.planSteps(album.id())).toBe(29);
            expect(plans.of(album.id()).toState()).toEqual(plan.toState());
        });

        it('round-trips custom, moved and closed steps, and deletes a removed custom step', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            releases.add(ep);
            const plan = planOf(ep);
            plans.save(plan);
            const vinyl = plan.addStep(newId<'PlanStep'>(), 'Vinyl test pressing', 'production', -90, NOW).id();
            const party = plan.addStep(newId<'PlanStep'>(), 'Listening party', 'release', -1, NOW).id();
            const photo = plan.step('photo_shoot')?.id() ?? newId<'PlanStep'>();
            plan.moveStep(photo, day('2027-06-20'), ep.releaseOn());
            plan.editStep(vinyl, 'Vinyl proofs', 'Two copies.');
            plan.setStepStatus(party, 'skipped', LATER);
            plans.save(plan);
            expect(plans.of(ep.id()).toState()).toEqual(plan.toState());
            expect(rows.planSteps(ep.id())).toBe(33);
            plan.deleteStep(party);
            plan.catchUp('done', ep.releaseOn(), day('2027-08-01'), LATER);
            plans.save(plan);
            expect(rows.planSteps(ep.id())).toBe(32);
            expect(plans.of(ep.id()).toState()).toEqual(plan.toState());
            expect(plans.getByStep(vinyl).stepById(vinyl).toState()).toMatchObject({
                key: null,
                title: 'Vinyl proofs',
                notes: 'Two copies.',
                offsetDays: -90,
                position: 38,
                status: 'done',
                completedAt: LATER,
            });
        });

        it('reads the whole catalogue in one snapshot', () => {
            const song = stored('She Needs Help');
            const ep = newRelease('Untitled EP', 'ep');
            releases.add(ep);
            plans.save(planOf(ep));
            const snapshot = new SqliteCatalogReader(
                releases,
                songs,
                plans,
                new SqliteFileLinkRepository(database),
                new SqliteLibraryRootRepository(database),
                new SqlitePostRepository(database),
                new SqliteSongPromotionRepository(database),
                new SqlitePreferencesRepository(database),
                new FrozenClock(),
                new SqliteContributorRepository(database),
                new SqliteSongCreditsRepository(database),
                new SqliteClipRepository(database),
                new SqliteShootRepository(database),
                new SqliteSeriesRepository(database),
            ).snapshot();
            expect([snapshot.releases.length, snapshot.songs.map((candidate) => candidate.id()), snapshot.plans.length]).toEqual([
                1,
                [song.id()],
                1,
            ]);
        });
    });

    describe('links', () => {
        it('resolves absolute and rooted link paths, with their kind, target and file type', () => {
            const ep = newRelease('Untitled EP', 'ep');
            releases.add(ep);
            const target = { type: 'release' as const, id: ep.id() };
            const root = rows.root('Nextcloud', '/Users/louis/Nextcloud/Injust');
            const rooted = rows.rootedLink({ kind: 'artwork', target, rootId: root, relativePath: 'Untitled EP Release/Artwork.png' });
            const whole = rows.rootedLink({
                kind: 'folder',
                target,
                rootId: rows.root('Music', '/Users/louis/Music/Injust'),
                relativePath: '.',
            });
            const absolute = rows.link({ kind: 'visual', target, path: '/Volumes/Drive/teaser.psd' });
            const paths = new SqliteLinkPaths(database);
            expect([rooted, whole, absolute].map((id) => paths.get(id as Id<'FileLink'>)?.path)).toEqual([
                '/Users/louis/Nextcloud/Injust/Untitled EP Release/Artwork.png',
                '/Users/louis/Music/Injust',
                '/Volumes/Drive/teaser.psd',
            ]);
            expect(paths.get(newId<'FileLink'>())).toBeNull();
            const links = new SqliteReleaseLinks(paths);
            const cover = links.get(rooted as Id<'FileLink'>);
            expect([cover.kind(), cover.target(), cover.fileType()]).toEqual(['artwork', target, 'image']);
            expect(links.get(absolute as Id<'FileLink'>).fileType()).toBe('image_other');
            expect(() => links.get(newId<'FileLink'>())).toThrow(NotFound);
        });

        it('reports the links whose file cannot be read', async () => {
            const ep = newRelease('Untitled EP', 'ep');
            releases.add(ep);
            const target = { type: 'release' as const, id: ep.id() };
            writeFileSync(dir.join('cover.png'), 'png');
            const present = rows.link({ kind: 'artwork', target, path: dir.join('cover.png') });
            const gone = rows.link({ kind: 'artwork', target, path: dir.join('gone.png') });
            const reader = new LinkReader(new CachedFileProbe(new NodeFileSystem(), new FrozenClock()), { canOpen: () => false }, dir.path);
            const missing = await reader.missing(new SqliteFileLinkRepository(database).all(), LinkReader.rootsById([]));
            expect(missing.has(present as Id<'FileLink'>)).toBe(false);
            expect([...missing]).toEqual([gone]);
        });
    });
});
