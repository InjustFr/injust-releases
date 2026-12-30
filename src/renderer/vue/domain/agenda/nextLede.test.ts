import { describe, expect, it } from 'vitest';
import { nextView as fullView, stageItem, stepItem } from '../../testing/fixtures';
import { nextLede, nextState } from './nextLede';
import { deadlinesOnly } from './rows';

const nextView = (...args: Parameters<typeof fullView>) => deadlinesOnly(fullView(...args));

describe('What’s next lede', () => {
    it('counts late and due deadlines', () => {
        const view = nextView({
            overdue: [stepItem({ id: 'sacem' }), stepItem({ id: 'shoot' })],
            thisWeek: [stepItem({ id: 'a' }), stepItem({ id: 'b' }), stepItem({ id: 'c' })],
        });
        expect(nextLede(view, true)).toEqual([
            { key: 'next.lede.date', day: '2027-07-01' },
            { key: 'next.lede.late', count: 2 },
            { key: 'next.lede.due', count: 3 },
        ]);
        expect(nextState(view, true)).toBe('busy');
    });

    it('says nothing else is due when only late deadlines are listed this week', () => {
        const view = nextView({ overdue: [stageItem()], nextWeek: [stepItem()] });
        expect(nextLede(view, true).slice(1)).toEqual([{ key: 'next.lede.late', count: 1 }, { key: 'next.lede.nothingElse' }]);
    });

    it('counts deadlines due by Friday alone', () => {
        expect(nextLede(nextView({ thisWeek: [stepItem()] }), true)[1]).toEqual({ key: 'next.lede.dueOnly', count: 1 });
    });

    it('names the first deadline when the week is quiet', () => {
        const first = stepItem({ id: 'pitch', deadline: '2027-08-20' });
        const view = nextView({ later: [first, stepItem({ id: 'other', deadline: '2027-08-27' })] });
        expect(nextState(view, true)).toBe('quiet');
        expect(nextLede(view, true)[1]).toEqual({ key: 'next.lede.quiet', item: first });
        expect(nextLede(nextView({ beyondCount: 3 }), true)[1]).toEqual({ key: 'next.lede.nothingDue' });
    });

    it('tells a first run from a catalogue with nothing dated', () => {
        expect(nextState(nextView(), false)).toBe('empty');
        expect(nextLede(nextView(), false)).toEqual([{ key: 'next.lede.empty' }]);
        expect(nextLede(nextView({ today: '2026-10-08' }), true)).toEqual([
            { key: 'next.lede.date', day: '2026-10-08' },
            { key: 'next.lede.noDates' },
        ]);
    });

    it('adds the videos to post today after the deadlines, never on an empty page', () => {
        const view = nextView({ thisWeek: [stepItem()] });
        expect(nextLede(view, true, 1).at(-1)).toEqual({ key: 'next.lede.videos', count: 1 });
        expect(nextLede(view, true, 0).some((part) => part.key === 'next.lede.videos')).toBe(false);
        expect(nextLede(nextView(), false, 2)).toEqual([{ key: 'next.lede.empty' }]);
    });
});
