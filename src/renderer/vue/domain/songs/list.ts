import type { ListedSongView, ReleaseRefView, SongState, SongSummaryView } from '../../../../contract/views';
import { searchable } from '../releases/addSongs';
import { matchesOpinions, NO_OPINION_FILTERS, type OpinionFilters } from './opinions';

export type SongFilter = 'all' | SongState;
export type SortColumn = 'title' | 'progress' | 'neededBy';
export type SortDirection = 'ascending' | 'descending';

export const VIEWS_SOURCES = ['instagram', 'tiktok', 'youtube_shorts'] as const;
export type ViewsSource = (typeof VIEWS_SOURCES)[number];

export type SongSort = { column: SortColumn; direction: SortDirection } | { column: 'views'; source: ViewsSource };

export type SongCounts = Record<SongFilter, number>;

export const SONG_FILTERS: readonly SongFilter[] = ['all', 'idea', 'in_progress', 'finished', 'shelved'];

const GROUP_ORDER: Record<SongState, number> = { in_progress: 0, idea: 1, finished: 2, shelved: 3 };

export function parseFilter(value: unknown): SongFilter {
    return typeof value === 'string' && (SONG_FILTERS as readonly string[]).includes(value) ? (value as SongFilter) : 'all';
}

export function songCounts(songs: readonly Pick<SongSummaryView, 'state'>[]): SongCounts {
    const counts: SongCounts = { all: 0, idea: 0, in_progress: 0, finished: 0, shelved: 0 };
    for (const song of songs) {
        counts[song.state] += 1;
        if (song.state !== 'shelved') {
            counts.all += 1;
        }
    }
    return counts;
}

export function matchesQuery(title: string, query: string): boolean {
    const wanted = searchable(query);
    return wanted === '' || searchable(title).includes(wanted);
}

export function filterSongs<S extends Pick<SongSummaryView, 'state' | 'title' | 'take' | 'closeness'>>(
    songs: readonly S[],
    filter: SongFilter,
    query: string,
    opinions: OpinionFilters = NO_OPINION_FILTERS,
): S[] {
    return songs.filter(
        (song) =>
            (filter === 'all' ? song.state !== 'shelved' : song.state === filter) &&
            matchesQuery(song.title, query) &&
            (filter !== 'idea' || matchesOpinions(song, opinions)),
    );
}

const newestFirst = (a: Pick<SongSummaryView, 'createdAt'>, b: Pick<SongSummaryView, 'createdAt'>): number =>
    b.createdAt.localeCompare(a.createdAt);

const neededDay = (song: Pick<SongSummaryView, 'neededBy'>): string | null => song.neededBy?.day ?? null;

function byNeededDay(a: Pick<SongSummaryView, 'neededBy'>, b: Pick<SongSummaryView, 'neededBy'>): number {
    const left = neededDay(a);
    const right = neededDay(b);
    if (left === right) {
        return 0;
    }
    if (left === null) {
        return 1;
    }
    return right === null ? -1 : left.localeCompare(right);
}

type Sortable = Pick<SongSummaryView, 'state' | 'title' | 'progress' | 'neededBy' | 'createdAt'> &
    Partial<Pick<ListedSongView, 'videoViews'>>;

const viewsOn = (song: Sortable, source: ViewsSource): number => song.videoViews?.find((figure) => figure.source === source)?.views ?? -1;

export function defaultOrder<S extends Sortable>(songs: readonly S[]): S[] {
    return [...songs].sort((a, b) => {
        const group = GROUP_ORDER[a.state] - GROUP_ORDER[b.state];
        if (group !== 0) {
            return group;
        }
        if (a.state === 'in_progress') {
            return byNeededDay(a, b) || b.progress - a.progress || newestFirst(a, b);
        }
        return newestFirst(a, b);
    });
}

export function sortSongs<S extends Sortable>(songs: readonly S[], sort: SongSort | null, collator: Intl.Collator): S[] {
    if (sort === null) {
        return defaultOrder(songs);
    }
    const ordered = defaultOrder(songs);
    if (sort.column === 'views') {
        return ordered.sort((a, b) => viewsOn(b, sort.source) - viewsOn(a, sort.source));
    }
    const sign = sort.direction === 'ascending' ? 1 : -1;
    return ordered
        .map((song, index) => ({ song, index }))
        .sort((a, b) => {
            if (sort.column === 'neededBy') {
                const left = neededDay(a.song);
                const right = neededDay(b.song);
                if (left === null || right === null) {
                    return left === right ? a.index - b.index : left === null ? 1 : -1;
                }
                return sign * left.localeCompare(right) || a.index - b.index;
            }
            const compared = sort.column === 'title' ? collator.compare(a.song.title, b.song.title) : a.song.progress - b.song.progress;
            return sign * compared || a.index - b.index;
        })
        .map(({ song }) => song);
}

const FIRST_DIRECTION: Record<SortColumn, SortDirection> = { title: 'ascending', progress: 'descending', neededBy: 'ascending' };

export function nextSort(current: SongSort | null, column: SortColumn): SongSort | null {
    if (current?.column !== column) {
        return { column, direction: FIRST_DIRECTION[column] };
    }
    if (current.direction === FIRST_DIRECTION[column]) {
        return { column, direction: current.direction === 'ascending' ? 'descending' : 'ascending' };
    }
    return null;
}

export function parseSort(value: unknown): SongSort | null {
    if (typeof value !== 'string') {
        return null;
    }
    const [column, direction] = value.split('.');
    if (column === 'views') {
        const source = VIEWS_SOURCES.find((candidate) => candidate === direction);
        return source === undefined ? null : { column, source };
    }
    const columns: readonly string[] = ['title', 'progress', 'neededBy'];
    if (column === undefined || !columns.includes(column) || (direction !== 'ascending' && direction !== 'descending')) {
        return null;
    }
    return { column: column as SortColumn, direction };
}

export function sortParam(sort: SongSort | null): string | undefined {
    if (sort === null) {
        return undefined;
    }
    return `${sort.column}.${sort.column === 'views' ? sort.source : sort.direction}`;
}

export type SongNow =
    | { kind: 'stage'; key: string | null; title: string | null }
    | { kind: 'finishedFinal' }
    | { kind: 'finishedNoFinal' }
    | { kind: 'shelved' }
    | { kind: 'none' };

export function songNow(song: Pick<SongSummaryView, 'state' | 'currentStage' | 'hasFinalMaster'>): SongNow {
    if (song.state === 'shelved') {
        return { kind: 'shelved' };
    }
    if (song.state === 'finished') {
        return song.hasFinalMaster ? { kind: 'finishedFinal' } : { kind: 'finishedNoFinal' };
    }
    const stage = song.currentStage;
    return stage === null ? { kind: 'none' } : { kind: 'stage', key: stage.key, title: stage.title };
}

export interface SongOn {
    releases: ReleaseRefView[];
    singles: ReleaseRefView[];
}

export function songOn(releases: readonly ReleaseRefView[]): SongOn {
    return {
        releases: releases.filter((release) => release.type !== 'single'),
        singles: releases.filter((release) => release.type === 'single'),
    };
}
