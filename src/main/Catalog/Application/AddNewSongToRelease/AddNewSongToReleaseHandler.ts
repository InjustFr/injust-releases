import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import { newId } from '../../../Shared/Domain/Id';
import { DefaultStageTemplate } from '../../../Studio/Domain/DefaultStageTemplate';
import { Song } from '../../../Studio/Domain/Song';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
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
