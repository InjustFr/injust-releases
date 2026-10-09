import type { ContributorInput } from '../../../Domain/Credits/Contributor';
import type { Id } from '../../../Domain/Shared/Id';

export interface CreateContributor extends ContributorInput {
    readonly id: Id<'Contributor'> | null;
}
