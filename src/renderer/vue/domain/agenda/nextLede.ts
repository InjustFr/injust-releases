import type { DayString } from '../../../../contract/views';
import type { DeadlineItem, DeadlineNextView } from './rows';

export type NextLedePart =
    | { key: 'next.lede.empty' }
    | { key: 'next.lede.date'; day: DayString }
    | { key: 'next.lede.noDates' }
    | { key: 'next.lede.late'; count: number }
    | { key: 'next.lede.due'; count: number }
    | { key: 'next.lede.dueOnly'; count: number }
    | { key: 'next.lede.nothingElse' }
    | { key: 'next.lede.quiet'; item: DeadlineItem }
    | { key: 'next.lede.nothingDue' }
    | { key: 'next.lede.videos'; count: number };

export type NextState = 'empty' | 'noDates' | 'quiet' | 'busy';

export type NextSource = Pick<DeadlineNextView, 'today' | 'overdue' | 'thisWeek' | 'nextWeek' | 'later' | 'beyondCount'>;

export function nextState(view: NextSource, anything: boolean): NextState {
    const listed = view.overdue.length + view.thisWeek.length + view.nextWeek.length + view.later.length;
    if (listed === 0 && view.beyondCount === 0) {
        return anything ? 'noDates' : 'empty';
    }
    return view.overdue.length + view.thisWeek.length + view.nextWeek.length === 0 ? 'quiet' : 'busy';
}

export function nextLede(view: NextSource, anything: boolean, videosToday = 0): NextLedePart[] {
    const parts = deadlineLede(view, anything);
    return videosToday > 0 && nextState(view, anything) !== 'empty' ? [...parts, { key: 'next.lede.videos', count: videosToday }] : parts;
}

function deadlineLede(view: NextSource, anything: boolean): NextLedePart[] {
    const state = nextState(view, anything);
    if (state === 'empty') {
        return [{ key: 'next.lede.empty' }];
    }
    const date: NextLedePart = { key: 'next.lede.date', day: view.today };
    if (state === 'noDates') {
        return [date, { key: 'next.lede.noDates' }];
    }
    const late = view.overdue.length;
    const due = view.thisWeek.length;
    if (late > 0) {
        return [
            date,
            { key: 'next.lede.late', count: late },
            due > 0 ? { key: 'next.lede.due', count: due } : { key: 'next.lede.nothingElse' },
        ];
    }
    if (due > 0) {
        return [date, { key: 'next.lede.dueOnly', count: due }];
    }
    const first = view.nextWeek[0] ?? view.later[0];
    return [date, first === undefined ? { key: 'next.lede.nothingDue' } : { key: 'next.lede.quiet', item: first }];
}
