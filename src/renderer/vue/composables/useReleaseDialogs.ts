import { reactive } from 'vue';
import type { ReleaseSummaryView } from '../../../contract/views';

export type ReleaseTarget = Pick<ReleaseSummaryView, 'id' | 'title' | 'type' | 'releaseOn' | 'out' | 'parent' | 'singleCount'>;

interface ReleaseDialogState {
    creating: boolean;
    rescheduling: ReleaseTarget | null;
    retyping: ReleaseTarget | null;
}

const state = reactive<ReleaseDialogState>({ creating: false, rescheduling: null, retyping: null });

export function useReleaseDialogs() {
    return {
        state,
        create: (): void => {
            state.creating = true;
        },
        reschedule: (release: ReleaseTarget): void => {
            state.rescheduling = { ...release };
        },
        changeType: (release: ReleaseTarget): void => {
            state.retyping = { ...release };
        },
    };
}
