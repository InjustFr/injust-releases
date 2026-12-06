import type { Id } from '../../../Domain/Shared/Id';

export interface ChooseRhythmSeries {
    readonly seriesId: Id<'Series'> | null;
}
