import type { PostKey } from '../../Domain/PostKey';
import type { Id } from '../../../Shared/Domain/Id';

export interface ReplacePostSeries {
    readonly key: PostKey;
    readonly seriesId: Id<'Series'>;
    readonly songId?: Id<'Song'> | null;
}
