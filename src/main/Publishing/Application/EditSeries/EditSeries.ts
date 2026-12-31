import type { SeriesDay } from '../SeriesShifts';
import type { SeriesFields } from '../../Domain/Series';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface EditSeries {
    readonly seriesId: Id<'Series'>;
    readonly fields: SeriesFields;
    readonly everyDays: number | null;
    readonly firstOn: Day | null;
    readonly days?: readonly SeriesDay[];
}
