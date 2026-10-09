export const WeekMoment = {
    Eve: 'eve',
    Morning: 'morning',
    Midday: 'midday',
    Evening: 'evening',
    DayAfter: 'day_after',
} as const;
export type WeekMoment = (typeof WeekMoment)[keyof typeof WeekMoment];
