import type { SeriesVideoRequest } from '../../../../contract/channels';
import type { DayString } from '../../../../contract/views';
import { addDays } from '../dates/days';

export interface VideoDay {
    weekday: DayString | null;
    week: number | null;
    n: number;
}

export const firstVideoDay = (videos: readonly SeriesVideoRequest[]): number => Math.min(...videos.map((video) => video.day));

export function videoDay(day: number, first: number, everyDays: number, firstOn: DayString | null): VideoDay {
    const n = day - first + 1;
    const weekly = firstOn !== null && everyDays % 7 === 0;
    return {
        weekday: weekly ? addDays(firstOn, day - 1) : null,
        week: weekly && everyDays > 7 ? Math.floor((n - 1) / 7) + 1 : null,
        n,
    };
}

export function freeDays(videos: readonly SeriesVideoRequest[], everyDays: number): number[] {
    const first = firstVideoDay(videos);
    const taken = new Set(videos.map((video) => video.day));
    return Array.from({ length: everyDays }, (_, index) => first + index).filter((day) => !taken.has(day));
}

export function nextFreeDay(videos: readonly SeriesVideoRequest[], everyDays: number): number | null {
    const free = freeDays(videos, everyDays);
    const last = Math.max(...videos.map((video) => video.day));
    return free.find((day) => day > last) ?? free[0] ?? null;
}
