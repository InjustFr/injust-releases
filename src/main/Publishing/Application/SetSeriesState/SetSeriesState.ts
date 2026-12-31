import type { SeriesDay } from '../SeriesShifts';
import type { SeriesState } from '../../Domain/SeriesState';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface SetSeriesState {
    readonly seriesId: Id<'Series'>;
    readonly state: SeriesState;
    readonly firstOn: Day | null;
    readonly everyDays: number | null;
    readonly days?: readonly SeriesDay[];
}
