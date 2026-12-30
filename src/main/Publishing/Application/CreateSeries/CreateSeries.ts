import type { SeriesFields } from '../../Domain/Series';
import type { SeriesState } from '../../Domain/SeriesState';
import type { Day } from '../../../Shared/Domain/Day';

export interface CreateSeries {
    readonly fields: SeriesFields;
    readonly everyDays: number;
    readonly firstOn: Day | null;
    readonly state: SeriesState;
}
