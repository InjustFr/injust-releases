import type { DayString, StatDayView } from '../../../../contract/views';
import { addDays, daysBetween } from '../dates/days';

export type DailyMetric = 'streams' | 'monthlyListeners' | 'followers';
export type DailyRange = '28' | '90' | '365' | 'all';

export const DAILY_METRICS: readonly DailyMetric[] = ['streams', 'monthlyListeners', 'followers'];
export const DAILY_RANGES: readonly DailyRange[] = ['28', '90', '365', 'all'];

export interface DailyPoint {
    day: DayString;
    value: number | null;
}

export function dailyPoints(days: readonly StatDayView[], asOf: DayString, metric: DailyMetric, range: DailyRange): DailyPoint[] {
    const first = days[0]?.day;
    if (first === undefined) {
        return [];
    }
    const last = days.at(-1)?.day ?? asOf;
    const end = last > asOf ? last : asOf;
    const start = range === 'all' ? first : addDays(end, 1 - Number(range));
    const byDay = new Map(days.map((entry) => [entry.day, entry[metric]]));
    return Array.from({ length: daysBetween(start, end) + 1 }, (_, offset) => {
        const day = addDays(start, offset);
        return { day, value: byDay.get(day) ?? null };
    });
}

export function dailySummary(points: readonly DailyPoint[]): { min: number | null; max: number | null; gaps: number } {
    let min: number | null = null;
    let max: number | null = null;
    let gaps = 0;
    for (const { value } of points) {
        if (value === null) {
            gaps += 1;
        } else {
            min = min === null ? value : Math.min(min, value);
            max = max === null ? value : Math.max(max, value);
        }
    }
    return { min, max, gaps };
}

export function dailyPath(points: readonly DailyPoint[], max: number): string {
    const parts: string[] = [];
    points.forEach((point, index) => {
        if (point.value === null) {
            return;
        }
        const x = String(index);
        const y = String(Math.round((100 - (max === 0 ? 0 : (point.value / max) * 100)) * 100) / 100);
        const joined = (points[index - 1]?.value ?? null) !== null;
        const alone = !joined && (points[index + 1]?.value ?? null) === null;
        parts.push(`${joined ? 'L' : 'M'}${x} ${y}${alone ? 'h0' : ''}`);
    });
    return parts.join(' ');
}
