import type { Id } from '../../../Shared/Domain/Id';

export interface DeleteSeries {
    readonly seriesId: Id<'Series'>;
}
