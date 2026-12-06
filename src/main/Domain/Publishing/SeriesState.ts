export const SeriesState = {
    Pilot: 'pilot',
    Active: 'active',
    Paused: 'paused',
    Ended: 'ended',
} as const;
export type SeriesState = (typeof SeriesState)[keyof typeof SeriesState];

export const SERIES_STATES: readonly SeriesState[] = Object.values(SeriesState);

export const SeriesStates = {
    generates(state: SeriesState): boolean {
        return state === SeriesState.Pilot || state === SeriesState.Active;
    },
};
