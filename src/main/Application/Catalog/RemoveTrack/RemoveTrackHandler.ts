import type { ReleaseDetailView } from '../../../../contract/views';
import { SingleNeedsItsSong } from '../../../Domain/Catalog/Exception/SingleNeedsItsSong';
import { SongNotOnRelease } from '../../../Domain/Catalog/Exception/SongNotOnRelease';
import { TrackIsASingle } from '../../../Domain/Catalog/Exception/TrackIsASingle';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { RemoveTrack } from './RemoveTrack';

export class RemoveTrackHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: RemoveTrack): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const song = this.songs.get(command.songId);
            if (!release.hasSong(song.id())) {
                throw new SongNotOnRelease(song.title());
            }
            const single = this.releases.childrenOf(release.id()).find((child) => child.hasSong(song.id()));
            if (single !== undefined) {
                throw new TrackIsASingle(song.title(), single.title());
            }
            if (release.parentId() !== null && release.tracks().length === 1) {
                throw new SingleNeedsItsSong(release.title());
            }
            release.removeTrack(song, now);
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
