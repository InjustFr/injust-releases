import { reactive } from 'vue';
import type { SeriesListView, SeriesView } from '../../../contract/views';

export type SeriesDayAction = 'keep' | 'resume';

interface SeriesDialogsState {
    creating: boolean;
    editing: SeriesView | null;
    rhythmEveryDays: number;
    day: { series: SeriesView; action: SeriesDayAction } | null;
    rhythm: SeriesListView | null;
}

const state = reactive<SeriesDialogsState>({ creating: false, editing: null, rhythmEveryDays: 1, day: null, rhythm: null });

export function useSeriesDialogs() {
    return {
        state,
        create: (): void => {
            state.creating = true;
        },
        edit: (series: SeriesView, rhythmEveryDays: number): void => {
            state.rhythmEveryDays = rhythmEveryDays;
            state.editing = series;
        },
        keep: (series: SeriesView): void => {
            state.day = { series, action: 'keep' };
        },
        resume: (series: SeriesView): void => {
            state.day = { series, action: 'resume' };
        },
        chooseRhythm: (list: SeriesListView): void => {
            state.rhythm = list;
        },
    };
}
