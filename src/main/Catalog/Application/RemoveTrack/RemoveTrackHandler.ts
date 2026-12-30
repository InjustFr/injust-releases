import type { ReleaseDetailView } from '../../../../contract/views';
import { SongNotOnRelease } from '../../Domain/Exception/SongNotOnRelease';
import { TrackIsASingle } from '../../Domain/Exception/TrackIsASingle';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { SingleFamilies } from '../SingleFamilies';
import type { RemoveTrack } from './RemoveTrack';

export class RemoveTrackHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly families: SingleFamilies,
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
            this.families.editTracklist(release, () => {
                release.removeTrack(song, now);
            });
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
