import type { Id } from '../../../Domain/Shared/Id';

export interface DeleteSeries {
    readonly seriesId: Id<'Series'>;
}
