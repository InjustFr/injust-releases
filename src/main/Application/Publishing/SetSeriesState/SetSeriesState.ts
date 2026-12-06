import type { SeriesState } from '../../../Domain/Publishing/SeriesState';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface SetSeriesState {
    readonly seriesId: Id<'Series'>;
    readonly state: SeriesState;
    readonly firstOn: Day | null;
    readonly everyDays: number | null;
}
