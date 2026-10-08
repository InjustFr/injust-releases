import { describe, expect, it } from 'vitest';
import { countdownMessage, countdownOf } from './countdown';

const at = (daysToGo: number | null) => countdownOf({ daysToGo, releaseOn: daysToGo === null ? null : '2027-09-17' });

describe('countdown', () => {
    it('follows the countdown table', () => {
        expect(at(null)).toEqual({ kind: 'none' });
        expect(at(78)).toEqual({ kind: 'in', days: 78 });
        expect(at(2)).toEqual({ kind: 'in', days: 2 });
        expect(at(1)).toEqual({ kind: 'tomorrow' });
        expect(at(0)).toEqual({ kind: 'today' });
        expect(at(-1)).toEqual({ kind: 'outFor', days: 1 });
        expect(at(-27)).toEqual({ kind: 'outFor', days: 27 });
        expect(at(-28)).toEqual({ kind: 'outSince', day: '2027-09-17' });
    });

    it('names the message of each state', () => {
        const month = (day: string): string => `month of ${day}`;
        expect(countdownMessage(at(null), month)).toEqual({ key: 'releases.countdown.noDate', params: {} });
        expect(countdownMessage(at(78), month)).toEqual({ key: 'common.inDays', params: { n: 78 }, count: 78 });
        expect(countdownMessage(at(1), month).key).toBe('releases.countdown.tomorrow');
        expect(countdownMessage(at(0), month).key).toBe('releases.countdown.today');
        expect(countdownMessage(at(-12), month)).toEqual({ key: 'releases.countdown.outFor', params: { n: 12 }, count: 12 });
        expect(countdownMessage(at(-40), month)).toEqual({
            key: 'releases.countdown.outSince',
            params: { monthYear: 'month of 2027-09-17' },
        });
    });
});
