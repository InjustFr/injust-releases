import { ReleaseGenres } from '../../Domain/ReleaseGenres';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { EditReleaseGenres } from './EditReleaseGenres';

export class EditReleaseGenresHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: EditReleaseGenres): void {
        const genres = ReleaseGenres.of(command.genre, command.subgenre);
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            release.classify(genres, now);
            this.releases.save(release);
        });
    }
}
