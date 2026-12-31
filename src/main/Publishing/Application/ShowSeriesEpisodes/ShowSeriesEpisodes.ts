import type { Id } from '../../../Shared/Domain/Id';

export interface ShowSeriesEpisodes {
    readonly seriesId: Id<'Series'>;
}
