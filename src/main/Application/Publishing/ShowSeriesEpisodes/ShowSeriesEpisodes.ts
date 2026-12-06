import type { Id } from '../../../Domain/Shared/Id';

export interface ShowSeriesEpisodes {
    readonly seriesId: Id<'Series'>;
}
