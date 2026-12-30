import { Day } from '../../Domain/Day';

export const DayParameter = {
    of(raw: string): Day {
        return Day.of(raw);
    },

    nullable(raw: string | null): Day | null {
        return raw === null ? null : Day.of(raw);
    },
};
