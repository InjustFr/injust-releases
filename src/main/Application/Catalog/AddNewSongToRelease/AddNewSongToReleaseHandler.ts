import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { newId } from '../../../Domain/Shared/Id';
import { DefaultStageTemplate } from '../../../Domain/Studio/DefaultStageTemplate';
import { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { SingleFamilies } from '../SingleFamilies';
import type { AddNewSongToRelease } from './AddNewSongToRelease';

export class AddNewSongToReleaseHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly families: SingleFamilies,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AddNewSongToRelease): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const song = Song.create(newId<'Song'>(), command.title, DefaultStageTemplate, now);
            this.songs.add(song);
            this.families.editTracklist(release, () => {
                release.addTrack(song, now);
            });
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
