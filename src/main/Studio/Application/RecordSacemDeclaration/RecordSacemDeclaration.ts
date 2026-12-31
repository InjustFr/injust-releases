import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface RecordSacemDeclaration {
    readonly songId: Id<'Song'>;
    readonly on: Day | null;
}
