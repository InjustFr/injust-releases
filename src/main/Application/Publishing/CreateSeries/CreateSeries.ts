import type { SeriesFields } from '../../../Domain/Publishing/Series';
import type { SeriesState } from '../../../Domain/Publishing/SeriesState';
import type { Day } from '../../../Domain/Shared/Day';

export interface CreateSeries {
    readonly fields: SeriesFields;
    readonly everyDays: number;
    readonly firstOn: Day | null;
    readonly state: SeriesState;
}
