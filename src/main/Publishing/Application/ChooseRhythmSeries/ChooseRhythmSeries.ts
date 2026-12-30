import type { Id } from '../../../Shared/Domain/Id';

export interface ChooseRhythmSeries {
    readonly seriesId: Id<'Series'> | null;
}
