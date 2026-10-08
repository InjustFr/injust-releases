import { describe, expect, it } from 'vitest';
import { formatDuration, minutesOf } from './durations';

describe('durations', () => {
    it('writes minutes and seconds, with hours only past an hour', () => {
        expect(formatDuration(252)).toBe('4:12');
        expect(formatDuration(5)).toBe('0:05');
        expect(formatDuration(1264)).toBe('21:04');
        expect(formatDuration(3735)).toBe('1:02:15');
    });

    it('rounds to whole minutes for the type fit', () => {
        expect([minutesOf(1264), minutesOf(1290), minutesOf(29)]).toEqual([21, 22, 0]);
    });
});
