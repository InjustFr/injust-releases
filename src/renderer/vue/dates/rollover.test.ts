import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY_CHECK_MS, watchDayChange } from './rollover';

describe('day rollover (spec §4.5)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 9, 8, 23, 58));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('checks the date every minute and calls back once when the day changes', () => {
        const changes: string[] = [];
        const stop = watchDayChange((day) => changes.push(day));
        vi.advanceTimersByTime(DAY_CHECK_MS);
        expect(changes).toEqual([]);
        vi.advanceTimersByTime(DAY_CHECK_MS);
        expect(changes).toEqual(['2026-10-09']);
        vi.advanceTimersByTime(10 * DAY_CHECK_MS);
        expect(changes).toEqual(['2026-10-09']);
        stop();
        vi.setSystemTime(new Date(2026, 9, 10, 9, 0));
        vi.advanceTimersByTime(DAY_CHECK_MS);
        expect(changes).toEqual(['2026-10-09']);
    });
});
