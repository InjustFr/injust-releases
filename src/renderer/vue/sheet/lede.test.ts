import { describe, expect, it } from 'vitest';
import { ledeCounts, ledeText } from './lede';

const t = (key: string, params: Record<string, unknown> = {}, plural?: number): string =>
    `${key}${plural === undefined ? '' : `#${String(plural)}`}(${Object.entries(params)
        .map(([name, value]) => `${name}=${String(value)}`)
        .join(',')})`;

describe('Sheet lede (U10, U11)', () => {
    it('counts the fields to fill and the checks, or says there is nothing', () => {
        expect(ledeCounts({ toFill: 14, checks: 5 })).toEqual({ key: 'sheet.ledeCounts.both', fill: 14, checks: 5 });
        expect(ledeCounts({ toFill: 2, checks: 0 })).toEqual({ key: 'sheet.ledeCounts.fillOnly', fill: 2 });
        expect(ledeCounts({ toFill: 0, checks: 1 })).toEqual({ key: 'sheet.ledeCounts.checksOnly', checks: 1 });
        expect(ledeCounts({ toFill: 0, checks: 0 })).toEqual({ key: 'sheet.ledeCounts.none' });
    });

    it('opens with what the sheet is and ends with the safety line', () => {
        expect(ledeText({ toFill: 1, checks: 3 }, t)).toBe(
            'sheet.lede() sheet.ledeCounts.both(fill=sheet.ledeFill#1(n=1),checks=sheet.ledeChecks#3(n=3)) sheet.ledeSafe()',
        );
    });
});
