import type { SongCloseness, SongSummaryView, SongTake } from '../../../../contract/views';

export const SONG_TAKES: readonly SongTake[] = ['like', 'unsure', 'dislike'];
export const SONG_CLOSENESSES: readonly SongCloseness[] = ['rough', 'getting_there', 'nearly_there'];

export type TakeFilter = SongTake | 'none' | null;
export type ClosenessFilter = SongCloseness | null;

export interface OpinionFilters {
    take: TakeFilter;
    close: ClosenessFilter;
}

export const NO_OPINION_FILTERS: OpinionFilters = { take: null, close: null };

export const parseTake = (value: unknown): TakeFilter => (value === 'none' ? 'none' : (SONG_TAKES.find((take) => take === value) ?? null));

export const parseCloseness = (value: unknown): ClosenessFilter => SONG_CLOSENESSES.find((closeness) => closeness === value) ?? null;

export function matchesOpinions(song: Pick<SongSummaryView, 'take' | 'closeness'>, filters: OpinionFilters): boolean {
    const takeMatches = filters.take === null || (filters.take === 'none' ? song.take === null : song.take === filters.take);
    return takeMatches && (filters.close === null || song.closeness === filters.close);
}
