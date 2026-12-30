import type { DayString, PostSeriesView, PostView, SeriesRefView, SeriesView, VideoProgress } from '../../../../contract/views';
import { PILOT_EPISODES, READY_AHEAD } from './rules';

export interface SeriesSections {
    live: SeriesView[];
    paused: SeriesView[];
    ended: SeriesView[];
}

export type StateLine =
    { key: 'series.state.pilot'; made: number; of: number } | { key: 'series.state.active' | 'series.state.paused' | 'series.state.ended' };

export interface NextLine {
    key: `series.next.${VideoProgress}` | `series.next.${VideoProgress}Unnumbered`;
    day: DayString;
    n: number | null;
}

const byName = (first: SeriesView, second: SeriesView): number => first.name.localeCompare(second.name);
const nextDay = (series: SeriesView): string => series.next?.day ?? '9999-12-31';

export function seriesSections(series: readonly SeriesView[]): SeriesSections {
    const live = series.filter((entry) => entry.state === 'pilot' || entry.state === 'active');
    return {
        live: [
            ...live.filter((entry) => entry.feedsRhythm),
            ...live.filter((entry) => !entry.feedsRhythm).sort((first, second) => nextDay(first).localeCompare(nextDay(second))),
        ],
        paused: series.filter((entry) => entry.state === 'paused').sort(byName),
        ended: series.filter((entry) => entry.state === 'ended').sort(byName),
    };
}

export function stateLine(series: Pick<SeriesView, 'state' | 'pilot'>): StateLine {
    if (series.state === 'pilot') {
        return { key: 'series.state.pilot', made: Math.min(series.pilot?.made ?? 0, PILOT_EPISODES), of: PILOT_EPISODES };
    }
    return { key: `series.state.${series.state}` };
}

export function readyLine(series: Pick<SeriesView, 'state' | 'next' | 'readyAhead'>): { ready: number; of: number } | null {
    const live = series.state === 'pilot' || series.state === 'active';
    return live && series.next !== null && series.readyAhead < READY_AHEAD ? { ready: series.readyAhead, of: READY_AHEAD } : null;
}

export function nextLine(series: Pick<SeriesView, 'next'>): NextLine | null {
    const next = series.next;
    if (next === null) {
        return null;
    }
    return next.number === null
        ? { key: `series.next.${next.progress}Unnumbered`, day: next.day, n: null }
        : { key: `series.next.${next.progress}`, day: next.day, n: next.number };
}

export function seriesOptions(series: readonly SeriesView[], own: PostSeriesView | null): SeriesRefView[] {
    const options = rhythmChoices(series).map(({ id, name }) => ({ id, name }));
    return own === null || options.some((option) => option.id === own.id) ? options : [...options, { id: own.id, name: own.name }];
}

export function rhythmChoices(series: readonly SeriesView[]): SeriesView[] {
    return series.filter((entry) => entry.state !== 'ended');
}

export function postSeriesTitle(post: Pick<PostView, 'title' | 'kind'> & Partial<Pick<PostView, 'song' | 'series'>>): string | null {
    return post.title === null && post.kind === null && (post.song ?? null) === null ? (post.series?.name ?? null) : null;
}
