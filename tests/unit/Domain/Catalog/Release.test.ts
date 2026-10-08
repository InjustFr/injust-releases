import { describe, expect, it } from 'vitest';
import type { CoverCandidate } from '../../../../src/main/Domain/Catalog/CoverCandidate';
import { CoverMustBeAnImage } from '../../../../src/main/Domain/Catalog/Exception/CoverMustBeAnImage';
import { CoverNotLinkedToRelease } from '../../../../src/main/Domain/Catalog/Exception/CoverNotLinkedToRelease';
import { EmptyReleaseTitle } from '../../../../src/main/Domain/Catalog/Exception/EmptyReleaseTitle';
import { OnlySinglesHaveParents } from '../../../../src/main/Domain/Catalog/Exception/OnlySinglesHaveParents';
import { ReleaseNotOut } from '../../../../src/main/Domain/Catalog/Exception/ReleaseNotOut';
import { SingleParentMustBeEpOrAlbum } from '../../../../src/main/Domain/Catalog/Exception/SingleParentMustBeEpOrAlbum';
import { SongAlreadyOnRelease } from '../../../../src/main/Domain/Catalog/Exception/SongAlreadyOnRelease';
import { SongNotOnRelease } from '../../../../src/main/Domain/Catalog/Exception/SongNotOnRelease';
import { TracklistMismatch } from '../../../../src/main/Domain/Catalog/Exception/TracklistMismatch';
import { Release } from '../../../../src/main/Domain/Catalog/Release';
import { ReleaseTone } from '../../../../src/main/Domain/Catalog/ReleaseTone';
import { Upc } from '../../../../src/main/Domain/Catalog/Upc';
import type { FileKind } from '../../../../src/main/Domain/Library/FileKind';
import { FileType } from '../../../../src/main/Domain/Library/FileType';
import type { LinkTarget } from '../../../../src/main/Domain/Library/LinkTarget';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW, newSong } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, singleOf } from '../../../support/ReleaseFixtures';

const cover = (release: Release, kind: FileKind = 'artwork', fileType: FileType = FileType.Image, target?: LinkTarget): CoverCandidate => {
    const id = newId<'FileLink'>();
    return { id: () => id, kind: () => kind, target: () => target ?? { type: 'release', id: release.id() }, fileType: () => fileType };
};

describe('Release', () => {
    describe('R1 title and type', () => {
        it('creates a release with a normalized title, its type and no tracks', () => {
            const release = Release.create(newId<'Release'>(), '  Untitled   EP ', 'ep', null, ReleaseTone.Moss, NOW);
            expect(release.title()).toBe('Untitled EP');
            expect(release.type()).toBe('ep');
            expect(release.tone()).toBe('moss');
            expect(release.tracks()).toEqual([]);
            expect(release.parentId()).toBeNull();
            expect([release.createdAt(), release.updatedAt()]).toEqual([NOW, NOW]);
        });

        it('refuses an empty title, on creation and on rename', () => {
            expect(() => newRelease('   ', 'ep')).toThrow(EmptyReleaseTitle);
            const release = newRelease('Untitled EP', 'ep');
            expect(() => {
                release.rename('\n', LATER);
            }).toThrow(EmptyReleaseTitle);
        });

        it('truncates a title to 120 characters', () => {
            expect(newRelease('x'.repeat(130), 'album').title()).toHaveLength(120);
        });

        it('renames, describes, tags and paints, touching updatedAt', () => {
            const release = newRelease('Untitled EP', 'ep');
            release.rename('Darkest Memories', LATER);
            release.describe('  Mood board in the notes.  ', LATER);
            release.tag(Upc.of('0 123456 789012'), LATER);
            release.paint(ReleaseTone.Rust, LATER);
            expect([release.title(), release.notes(), release.upc()?.toString(), release.tone()]).toEqual([
                'Darkest Memories',
                'Mood board in the notes.',
                '0123456789012',
                'rust',
            ]);
            release.describe('  ', LATER);
            expect(release.notes()).toBeNull();
            expect(release.updatedAt()).toEqual(LATER);
        });
    });

    describe('R2, R3, R4 release date, out and countdown', () => {
        it('is unscheduled without a date: never out, no countdown', () => {
            const release = newRelease('Untitled EP', 'ep');
            expect(release.isOut(TODAY)).toBe(false);
            expect(release.daysToGo(TODAY)).toBeNull();
        });

        it('is out once the date is today or earlier, and counts the days to go', () => {
            expect(newRelease('A', 'single', '2026-10-09').isOut(TODAY)).toBe(false);
            expect(newRelease('A', 'single', '2026-10-08').isOut(TODAY)).toBe(true);
            expect(newRelease('A', 'single', '2026-10-07').isOut(TODAY)).toBe(true);
            expect(newRelease('A', 'ep', '2027-09-17').daysToGo(TODAY)).toBe(344);
            expect(newRelease('A', 'ep', '2026-10-08').daysToGo(TODAY)).toBe(0);
            expect(newRelease('A', 'ep', '2026-10-01').daysToGo(TODAY)).toBe(-7);
        });

        it('becomes upcoming again when moved into the future', () => {
            const release = newRelease('A', 'single', '2026-10-01');
            release.reschedule(day('2026-11-06'), TODAY, LATER);
            expect(release.isOut(TODAY)).toBe(false);
            expect(release.releaseOn()?.toString()).toBe('2026-11-06');
        });
    });

    describe('R7 cover', () => {
        it('chooses an artwork or visual image linked to the release, and clears it', () => {
            const release = newRelease('Untitled EP', 'ep');
            const artwork = cover(release);
            release.chooseCover(artwork, LATER);
            expect(release.coverLinkId()).toBe(artwork.id());
            const visual = cover(release, 'visual');
            release.chooseCover(visual, LATER);
            expect(release.coverLinkId()).toBe(visual.id());
            release.chooseCover(null, LATER);
            expect(release.coverLinkId()).toBeNull();
        });

        it('refuses a link that is not a previewable image of kind artwork or visual', () => {
            const release = newRelease('Untitled EP', 'ep');
            expect(() => {
                release.chooseCover(cover(release, 'artwork', FileType.ImageOther), LATER);
            }).toThrow(CoverMustBeAnImage);
            expect(() => {
                release.chooseCover(cover(release, 'master', FileType.Image), LATER);
            }).toThrow(CoverMustBeAnImage);
        });

        it('refuses a link of another release or of a song', () => {
            const release = newRelease('Untitled EP', 'ep');
            const other = newRelease('Darkest Memories', 'single');
            expect(() => {
                release.chooseCover(cover(other), LATER);
            }).toThrow(CoverNotLinkedToRelease);
            expect(() => {
                release.chooseCover(cover(release, 'artwork', FileType.Image, { type: 'song', id: release.id() }), LATER);
            }).toThrow(CoverNotLinkedToRelease);
            expect(release.coverLinkId()).toBeNull();
        });
    });

    describe('R8 release day', () => {
        it('records the celebration once, only when out', () => {
            const release = newRelease('She Needs Help', 'single', '2026-10-08');
            release.celebrate(TODAY, NOW);
            release.celebrate(TODAY, LATER);
            expect(release.celebratedAt()).toEqual(NOW);
            expect(() => {
                newRelease('Later', 'single', '2026-10-09').celebrate(TODAY, NOW);
            }).toThrow(ReleaseNotOut);
            expect(() => {
                newRelease('Someday', 'single').celebrate(TODAY, NOW);
            }).toThrow(ReleaseNotOut);
        });

        it('clears the record when rescheduled to a future day, and keeps it otherwise', () => {
            const release = newRelease('She Needs Help', 'single', '2026-10-01');
            release.celebrate(TODAY, NOW);
            release.reschedule(day('2026-10-02'), TODAY, LATER);
            expect(release.celebratedAt()).toEqual(NOW);
            release.reschedule(null, TODAY, LATER);
            expect(release.celebratedAt()).toEqual(NOW);
            release.reschedule(day('2026-10-09'), TODAY, LATER);
            expect(release.celebratedAt()).toBeNull();
        });
    });

    describe('K1 tracklist', () => {
        it('appends songs numbered 1..n', () => {
            const release = newRelease('Untitled EP', 'ep');
            const [a, b] = [newSong('Break Me'), newSong('She Needs Help')];
            release.addTrack(a, NOW);
            release.addTrack(b, LATER);
            expect(release.tracks()).toEqual([
                { songId: a.id(), position: 1, addedAt: NOW },
                { songId: b.id(), position: 2, addedAt: LATER },
            ]);
            expect([release.songIds(), release.firstSongId(), release.hasSong(b.id())]).toEqual([[a.id(), b.id()], a.id(), true]);
            expect(release.updatedAt()).toEqual(LATER);
        });

        it('refuses a song already on the release', () => {
            const release = newRelease('Untitled EP', 'ep');
            const song = newSong();
            release.addTrack(song, NOW);
            expect(() => {
                release.addTrack(song, LATER);
            }).toThrow(SongAlreadyOnRelease);
        });

        it('removes a track and renumbers the rest, refusing a song that is not on it', () => {
            const release = newRelease('Untitled EP', 'ep');
            const [a, b, c] = [newSong('A'), newSong('B'), newSong('C')];
            for (const song of [a, b, c]) {
                release.addTrack(song, NOW);
            }
            release.removeTrack(a, LATER);
            expect(release.tracks().map((track) => [track.songId, track.position])).toEqual([
                [b.id(), 1],
                [c.id(), 2],
            ]);
            expect(() => {
                release.removeTrack(a, LATER);
            }).toThrow(SongNotOnRelease);
            expect(release.firstSongId()).toBe(b.id());
        });

        it('restores tracks in position order', () => {
            const release = newRelease('Untitled EP', 'ep');
            const [a, b] = [newSong('A'), newSong('B')];
            release.addTrack(a, NOW);
            release.addTrack(b, NOW);
            const state = release.toState();
            const restored = Release.restore({ ...state, tracks: [...state.tracks].reverse() });
            expect(restored.toState()).toEqual(state);
        });
    });

    describe('K3 reorder', () => {
        const threeTracks = () => {
            const release = newRelease('Untitled EP', 'ep');
            const [a, b, c] = [newSong('A'), newSong('B'), newSong('C')] as const;
            for (const song of [a, b, c]) {
                release.addTrack(song, NOW);
            }
            return { release, a: a.id(), b: b.id(), c: c.id() };
        };

        it('reorders and renumbers when the same songs are listed', () => {
            const { release, a, b, c } = threeTracks();
            release.reorderTracks([c, a, b], LATER);
            expect(release.tracks().map((track) => [track.songId, track.position])).toEqual([
                [c, 1],
                [a, 2],
                [b, 3],
            ]);
            expect(release.updatedAt()).toEqual(LATER);
        });

        it('refuses a missing id, an unknown id or a duplicate', () => {
            const { release, a, b } = threeTracks();
            const before = release.toState();
            for (const order of [
                [a, b],
                [a, b, newSong().id()],
                [a, a, b],
            ]) {
                expect(() => {
                    release.reorderTracks(order, LATER);
                }).toThrow(TracklistMismatch);
            }
            expect(release.toState()).toEqual(before);
        });
    });

    describe('K6, K10, K11 parents', () => {
        it('attaches a single to an EP or an album, and moves it between parents', () => {
            const ep = newRelease('Untitled EP', 'ep');
            const album = newRelease('Darkest Memories', 'album');
            const single = singleOf(ep, 'She Needs Help', null);
            expect(single.parentId()).toBe(ep.id());
            single.attachTo(album, LATER);
            expect(single.parentId()).toBe(album.id());
        });

        it('refuses a parent for anything but a single, and a single as a parent', () => {
            const ep = newRelease('Untitled EP', 'ep');
            expect(() => {
                newRelease('Live EP', 'ep').attachTo(newRelease('Album', 'album'), LATER);
            }).toThrow(OnlySinglesHaveParents);
            expect(() => {
                newRelease('She Needs Help', 'single').attachTo(newRelease('Break Me', 'single'), LATER);
            }).toThrow(SingleParentMustBeEpOrAlbum);
            expect(ep.parentId()).toBeNull();
        });

        it('detaches a single and keeps its date and track', () => {
            const ep = newRelease('Untitled EP', 'ep');
            const single = singleOf(ep, 'She Needs Help', '2027-07-30');
            single.addTrack(newSong(), NOW);
            single.detach(LATER);
            expect([single.parentId(), single.releaseOn()?.toString(), single.tracks().length]).toEqual([null, '2027-07-30', 1]);
            single.detach(NOW);
            expect(single.updatedAt()).toEqual(LATER);
        });

        it('refuses to retype a single with a parent into an EP or album (K9)', () => {
            const single = singleOf(newRelease('Untitled EP', 'ep'), 'She Needs Help', null);
            expect(() => {
                single.retype('ep', LATER);
            }).toThrow(OnlySinglesHaveParents);
            const standalone = newRelease('Break Me', 'single');
            standalone.retype('ep', LATER);
            expect(standalone.type()).toBe('ep');
        });
    });

    it('round-trips its state', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        ep.addTrack(newSong(), NOW);
        ep.tag(Upc.of('123456789012'), LATER);
        const single = singleOf(ep, 'She Needs Help', '2027-07-30');
        expect(Release.restore(ep.toState()).toState()).toEqual(ep.toState());
        expect(Release.restore(single.toState()).toState()).toEqual(single.toState());
    });
});
