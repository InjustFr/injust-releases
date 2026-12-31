import type { ContributorsView } from '../../../../contract/views';
import type { ContributorRepository } from '../../Domain/ContributorRepository';
import type { SongCreditsRepository } from '../../Domain/SongCreditsRepository';
import { CreditsViews } from '../CreditsViews';

export class ListContributorsHandler {
    constructor(
        private readonly contributors: ContributorRepository,
        private readonly credits: SongCreditsRepository,
    ) {}

    handle(created: string | null = null): ContributorsView {
        return CreditsViews.list(this.contributors.all(), this.credits.all(), created);
    }
}
