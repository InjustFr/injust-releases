import type { Id } from '../../Shared/Domain/Id';
import { SingleHasNoTracks } from './Exception/SingleHasNoTracks';
import { SingleNeedsItsSong } from './Exception/SingleNeedsItsSong';
import { SongAlreadyASingle } from './Exception/SongAlreadyASingle';
import { SongNotOnRelease } from './Exception/SongNotOnRelease';
import type { Release } from './Release';
import { SingleSchedule } from './SingleSchedule';

export type SongTitleOf = (songId: Id<'Song'>) => string;

export const SingleFamily = {
    ensureValid(single: Release, parent: Release, siblings: readonly Release[], titleOf: SongTitleOf): void {
        const lead = single.firstSongId();
        if (lead === null) {
            throw new SingleHasNoTracks(single.title());
        }
        if (!parent.hasSong(lead)) {
            throw new SongNotOnRelease(titleOf(lead));
        }
        const others = siblings.filter((sibling) => sibling.id() !== single.id());
        const carried = single.songIds().find((songId) => parent.hasSong(songId) && others.some((sibling) => sibling.hasSong(songId)));
        if (carried !== undefined) {
            throw new SongAlreadyASingle(titleOf(carried));
        }
        const singleDay = single.releaseOn();
        const parentDay = parent.releaseOn();
        if (singleDay !== null && parentDay !== null) {
            SingleSchedule.ensureBefore({ title: single.title(), day: singleDay }, { title: parent.title(), day: parentDay });
        }
    },

    ensureLeadKept(single: Release, lead: Id<'Song'> | null, parent: Release): void {
        if (lead !== null && single.firstSongId() !== lead) {
            throw new SingleNeedsItsSong(single.title(), parent.title());
        }
    },
};
