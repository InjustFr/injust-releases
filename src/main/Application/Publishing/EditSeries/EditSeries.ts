import type { SeriesFields } from '../../../Domain/Publishing/Series';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface EditSeries {
    readonly seriesId: Id<'Series'>;
    readonly fields: SeriesFields;
    readonly everyDays: number | null;
    readonly firstOn: Day | null;
}
