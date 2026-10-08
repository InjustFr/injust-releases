import type { SongsView } from '../../../../contract/views';
import type { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { SongReleases } from '../SongReleases';
import { SongViews } from '../SongViews';

const newestFirst = (a: Song, b: Song): number =>
    b.createdAt().epochMs() - a.createdAt().epochMs() || (a.id() < b.id() ? 1 : a.id() > b.id() ? -1 : 0);

export class ListSongsHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: SongReleases,
        private readonly today: Today,
    ) {}

    handle(): SongsView {
        const today = this.today.date();
        const releases = this.releases.bySong();
        return {
            today: today.toString(),
            songs: this.songs
                .all()
                .sort(newestFirst)
                .map((song) => SongViews.summary(song, releases.get(song.id()) ?? [], today)),
        };
    }
}
