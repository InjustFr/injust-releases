export const StatPeriod = {
    SevenDays: '7day',
    TwentyEightDays: '28day',
    TwelveMonths: '12months',
    All: 'all',
    Unknown: 'unknown',
} as const;
export type StatPeriod = (typeof StatPeriod)[keyof typeof StatPeriod];

export const STAT_PERIODS: readonly StatPeriod[] = Object.values(StatPeriod);

const NAMED: readonly [RegExp, StatPeriod][] = [
    [/(^|[^0-9a-z])7-?days?([^a-z]|$)/u, StatPeriod.SevenDays],
    [/(^|[^0-9a-z])28-?days?([^a-z]|$)/u, StatPeriod.TwentyEightDays],
    [/(^|[^0-9a-z])12-?months?([^a-z]|$)/u, StatPeriod.TwelveMonths],
    [/(^|[^0-9a-z])(all|all-?time|lifetime)([^a-z]|$)/u, StatPeriod.All],
];

export const StatPeriods = {
    of(raw: string): StatPeriod {
        const period = STAT_PERIODS.find((candidate) => candidate === raw);
        if (period === undefined) {
            throw new RangeError(`Not a stats period: ${raw}`);
        }
        return period;
    },

    fromFileName(name: string): StatPeriod {
        const lower = name.toLowerCase();
        return NAMED.find(([pattern]) => pattern.test(lower))?.[1] ?? StatPeriod.Unknown;
    },
};
