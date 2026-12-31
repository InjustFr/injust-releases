import type { ContributorInput } from '../../Domain/Contributor';
import type { Id } from '../../../Shared/Domain/Id';

export interface EditContributor extends ContributorInput {
    readonly id: Id<'Contributor'>;
}
