import type { ReleaseTone } from '../../../Domain/Catalog/ReleaseTone';
import type { Id } from '../../../Domain/Shared/Id';

export interface EditRelease {
    readonly id: Id<'Release'>;
    readonly title: string;
    readonly upc: string | null;
    readonly notes: string | null;
    readonly tone: ReleaseTone;
}
