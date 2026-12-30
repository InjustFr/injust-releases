import type { Day } from '../../Shared/Domain/Day';

export const AgendaBucket = {
    Overdue: 'overdue',
    ThisWeek: 'thisWeek',
    NextWeek: 'nextWeek',
    Later: 'later',
    Beyond: 'beyond',
} as const;
export type AgendaBucket = (typeof AgendaBucket)[keyof typeof AgendaBucket];

export const AGENDA_HORIZON_DAYS = 56;
const WEEK_DAYS = 7;

export const AgendaWindow = {
    weekEnd(today: Day): Day {
        return today.fridayOnOrAfter();
    },

    nextWeekEnd(today: Day): Day {
        return today.fridayOnOrAfter().plus(WEEK_DAYS);
    },

    horizon(today: Day): Day {
        return today.plus(AGENDA_HORIZON_DAYS);
    },

    bucket(deadline: Day, today: Day): AgendaBucket {
        if (deadline.isBefore(today)) {
            return AgendaBucket.Overdue;
        }
        if (!deadline.isAfter(AgendaWindow.weekEnd(today))) {
            return AgendaBucket.ThisWeek;
        }
        if (!deadline.isAfter(AgendaWindow.nextWeekEnd(today))) {
            return AgendaBucket.NextWeek;
        }
        return deadline.isAfter(AgendaWindow.horizon(today)) ? AgendaBucket.Beyond : AgendaBucket.Later;
    },
};
