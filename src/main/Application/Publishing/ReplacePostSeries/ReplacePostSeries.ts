import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Id } from '../../../Domain/Shared/Id';

export interface ReplacePostSeries {
    readonly key: PostKey;
    readonly seriesId: Id<'Series'>;
    readonly songId?: Id<'Song'> | null;
}
