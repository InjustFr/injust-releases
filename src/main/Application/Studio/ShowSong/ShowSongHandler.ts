import type { SongDetailView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { SongReleases } from '../SongReleases';
import { SongViews } from '../SongViews';

export class ShowSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: SongReleases,
        private readonly today: Today,
    ) {}

    handle(id: Id<'Song'>): SongDetailView {
        const song = this.songs.get(id);
        return SongViews.detail(song, this.releases.of(id), this.today.date());
    }
}
