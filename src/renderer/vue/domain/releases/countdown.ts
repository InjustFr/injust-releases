import type { DayString } from '../../../../contract/views';

export const OUT_SINCE_AFTER = 28;

export type Countdown =
    | { kind: 'none' }
    | { kind: 'in'; days: number }
    | { kind: 'tomorrow' }
    | { kind: 'today' }
    | { kind: 'outFor'; days: number }
    | { kind: 'outSince'; day: DayString };

export function countdownOf(release: { daysToGo: number | null; releaseOn: DayString | null }): Countdown {
    const { daysToGo, releaseOn } = release;
    if (daysToGo === null || releaseOn === null) {
        return { kind: 'none' };
    }
    if (daysToGo > 1) {
        return { kind: 'in', days: daysToGo };
    }
    if (daysToGo === 1) {
        return { kind: 'tomorrow' };
    }
    if (daysToGo === 0) {
        return { kind: 'today' };
    }
    if (-daysToGo < OUT_SINCE_AFTER) {
        return { kind: 'outFor', days: -daysToGo };
    }
    return { kind: 'outSince', day: releaseOn };
}

export interface Message {
    key: string;
    params: Record<string, string | number>;
    count?: number;
}

export function countdownMessage(countdown: Countdown, monthYear: (day: DayString) => string): Message {
    switch (countdown.kind) {
        case 'none':
            return { key: 'releases.countdown.noDate', params: {} };
        case 'in':
            return { key: 'common.inDays', params: { n: countdown.days }, count: countdown.days };
        case 'tomorrow':
            return { key: 'releases.countdown.tomorrow', params: {} };
        case 'today':
            return { key: 'releases.countdown.today', params: {} };
        case 'outFor':
            return { key: 'releases.countdown.outFor', params: { n: countdown.days }, count: countdown.days };
        case 'outSince':
            return { key: 'releases.countdown.outSince', params: { monthYear: monthYear(countdown.day) } };
    }
}
