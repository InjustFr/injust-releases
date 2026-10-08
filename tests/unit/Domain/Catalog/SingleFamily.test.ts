import { describe, expect, it } from 'vitest';
import { SingleHasNoTracks } from '../../../../src/main/Domain/Catalog/Exception/SingleHasNoTracks';
import { SingleNeedsItsSong } from '../../../../src/main/Domain/Catalog/Exception/SingleNeedsItsSong';
import { SingleNotBeforeParent } from '../../../../src/main/Domain/Catalog/Exception/SingleNotBeforeParent';
import { SongAlreadyASingle } from '../../../../src/main/Domain/Catalog/Exception/SongAlreadyASingle';
import { SongNotOnRelease } from '../../../../src/main/Domain/Catalog/Exception/SongNotOnRelease';
import { SingleFamily } from '../../../../src/main/Domain/Catalog/SingleFamily';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { NOW, newSong } from '../../../support/SongFixtures';
import { newRelease, singleOf } from '../../../support/ReleaseFixtures';

describe('SingleFamily', () => {
    const a = newSong('Song A');
    const b = newSong('Song B');
    const c = newSong('Song C');
    const titles = new Map<Id<'Song'>, string>([a, b, c].map((song) => [song.id(), song.title()]));
    const titleOf = (songId: Id<'Song'>): string => titles.get(songId) ?? '';
    const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
    ep.addTrack(a, NOW);
    ep.addTrack(b, NOW);

    it('K11 accepts a single whose first song is on the parent and carried by no sibling', () => {
        const single = singleOf(ep, 'Song A', '2027-07-30');
        single.addTrack(a, NOW);
        single.addTrack(c, NOW);
        expect(() => {
            SingleFamily.ensureValid(single, ep, [single], titleOf);
        }).not.toThrow();
    });

    it('K11 refuses a single without a track, or whose first song is not on the parent', () => {
        const empty = singleOf(ep, 'Empty', null);
        expect(() => {
            SingleFamily.ensureValid(empty, ep, [], titleOf);
        }).toThrow(SingleHasNoTracks);
        const stranger = singleOf(ep, 'Song C', null);
        stranger.addTrack(c, NOW);
        stranger.addTrack(a, NOW);
        expect(() => {
            SingleFamily.ensureValid(stranger, ep, [], titleOf);
        }).toThrow(SongNotOnRelease);
    });

    it('K7 refuses a parent song that another single of the parent already carries', () => {
        const lead = singleOf(ep, 'Song A', null);
        lead.addTrack(a, NOW);
        const second = singleOf(ep, 'Song B', null);
        second.addTrack(b, NOW);
        second.addTrack(a, NOW);
        expect(() => {
            SingleFamily.ensureValid(second, ep, [lead, second], titleOf);
        }).toThrow(new SongAlreadyASingle('Song A'));
    });

    it('K8 refuses a single on or after the parent', () => {
        const late = singleOf(ep, 'Song A', '2027-09-17');
        late.addTrack(a, NOW);
        expect(() => {
            SingleFamily.ensureValid(late, ep, [], titleOf);
        }).toThrow(SingleNotBeforeParent);
    });

    it('K12 refuses a tracklist edit that changes the first song of an attached single', () => {
        const single = singleOf(ep, 'Song A', null);
        single.addTrack(a, NOW);
        single.addTrack(c, NOW);
        expect(() => {
            SingleFamily.ensureLeadKept(single, a.id(), ep);
        }).not.toThrow();
        single.reorderTracks([c.id(), a.id()], NOW);
        expect(() => {
            SingleFamily.ensureLeadKept(single, a.id(), ep);
        }).toThrow(new SingleNeedsItsSong('Song A', 'Untitled EP'));
        expect(() => {
            SingleFamily.ensureLeadKept(single, null, ep);
        }).not.toThrow();
    });
});
