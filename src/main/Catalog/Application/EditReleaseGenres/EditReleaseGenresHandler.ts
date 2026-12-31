import type { ReleaseDetailView } from '../../../../contract/views';
import { ReleaseGenres } from '../../Domain/ReleaseGenres';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { EditReleaseGenres } from './EditReleaseGenres';

export class EditReleaseGenresHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: EditReleaseGenres): Promise<ReleaseDetailView> {
        const genres = ReleaseGenres.of(command.genre, command.subgenre);
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            release.classify(genres, now);
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
