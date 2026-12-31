import type { ReleaseTone } from '../../Domain/ReleaseTone';
import type { Id } from '../../../Shared/Domain/Id';

export interface EditRelease {
    readonly id: Id<'Release'>;
    readonly title: string;
    readonly upc: string | null;
    readonly notes: string | null;
    readonly tone: ReleaseTone;
}
