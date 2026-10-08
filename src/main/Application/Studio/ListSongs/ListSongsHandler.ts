import type { SongsView } from '../../../../contract/views';
import type { Release } from '../../../Domain/Catalog/Release';
import { ReleaseOrder } from '../../../Domain/Catalog/ReleaseOrder';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import { SongViews } from '../SongViews';

const newestFirst = (a: Song, b: Song): number =>
    b.createdAt().epochMs() - a.createdAt().epochMs() || (a.id() < b.id() ? 1 : a.id() > b.id() ? -1 : 0);

export class ListSongsHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly today: Today,
    ) {}

    handle(): SongsView {
        const today = this.today.date();
        const bySong = new Map<string, Release[]>();
        for (const release of this.releases.all().sort(ReleaseOrder.byDate)) {
            for (const songId of release.songIds()) {
                bySong.set(songId, [...(bySong.get(songId) ?? []), release]);
            }
        }
        return {
            today: today.toString(),
            songs: this.songs
                .all()
                .sort(newestFirst)
                .map((song) => SongViews.summary(song, bySong.get(song.id()) ?? [], today)),
        };
    }
}
