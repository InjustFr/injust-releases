import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { SingleFamilies } from '../SingleFamilies';
import type { AddTrack } from './AddTrack';

export class AddTrackHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly families: SingleFamilies,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AddTrack): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const song = this.songs.get(command.songId);
            this.families.editTracklist(release, () => {
                release.addTrack(song, now, command.position);
            });
            if (song.isShelved()) {
                song.unshelve(now);
                this.songs.save(song);
            }
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
