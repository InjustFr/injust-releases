import type { StatMetricKey, StatSource, StatVideoView } from '../../../../contract/views';
import { STAT_SOURCES } from './figures';

export const VIDEOS_PAGE = 20;
export const NONE = 'none';

const OWN_METRICS: readonly StatMetricKey[] = ['reach', 'likes', 'comments', 'shares', 'saves', 'follows', 'watch_hours', 'subscribers'];

export type VideoColumn = 'day' | 'song' | 'series' | 'platform' | 'views' | 'engagement' | 'sharesPer100' | StatMetricKey;

export interface VideoSort {
    column: VideoColumn;
    descending: boolean;
}

export interface VideoFilter {
    source: StatSource | null;
    series: string | null;
    song: string | null;
}

export function filterVideos(videos: readonly StatVideoView[], filter: VideoFilter): StatVideoView[] {
    return videos.filter(
        (video) =>
            (filter.source === null || video.source === filter.source) &&
            (filter.series === null || (video.series?.id ?? NONE) === filter.series) &&
            (filter.song === null || (video.song?.id ?? NONE) === filter.song),
    );
}

export function ownColumns(videos: readonly StatVideoView[]): StatMetricKey[] {
    return OWN_METRICS.filter((key) => videos.some((video) => typeof video.metrics[key] === 'number'));
}

export const TEXT_COLUMNS: readonly VideoColumn[] = ['song', 'series', 'platform'];

export function nextSort(current: VideoSort, column: VideoColumn): VideoSort {
    return current.column === column ? { column, descending: !current.descending } : { column, descending: !TEXT_COLUMNS.includes(column) };
}

function sortValue(video: StatVideoView, column: VideoColumn): number | string | null {
    switch (column) {
        case 'day':
            return video.day;
        case 'song':
            return video.song?.title ?? null;
        case 'series':
            return video.series?.name ?? null;
        case 'platform':
            return STAT_SOURCES.indexOf(video.source);
        case 'engagement':
            return video.engagement;
        case 'sharesPer100':
            return video.sharesPer100;
        default:
            return video.metrics[column] ?? null;
    }
}

export function sortVideos(videos: readonly StatVideoView[], sort: VideoSort): StatVideoView[] {
    const direction = sort.descending ? -1 : 1;
    return videos
        .map((video) => ({ video, value: sortValue(video, sort.column) }))
        .sort((a, b) => {
            if (a.value === null || b.value === null) {
                return Number(a.value === null) - Number(b.value === null);
            }
            return (
                direction *
                (typeof a.value === 'number' && typeof b.value === 'number'
                    ? a.value - b.value
                    : String(a.value).localeCompare(String(b.value), 'fr', { numeric: true }))
            );
        })
        .map((entry) => entry.video);
}

export function videoOptions(videos: readonly StatVideoView[], field: 'series' | 'song'): { value: string; label: string | null }[] {
    const found = new Map<string, string | null>();
    for (const video of videos) {
        const entry = field === 'series' ? video.series : video.song;
        found.set(entry?.id ?? NONE, entry === null ? null : 'name' in entry ? entry.name : entry.title);
    }
    return [...found]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => Number(a.label === null) - Number(b.label === null) || (a.label ?? '').localeCompare(b.label ?? '', 'fr'));
}
