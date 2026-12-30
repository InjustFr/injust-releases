import { reactive } from 'vue';
import type { ReleaseDetailView, ReleaseSummaryView } from '../../../contract/views';

export type ReleaseTarget = Pick<ReleaseSummaryView, 'id' | 'title' | 'type' | 'releaseOn' | 'out' | 'parent' | 'singleCount'>;

export type EditTarget = Pick<ReleaseDetailView, 'id' | 'title' | 'upc' | 'notes' | 'tone'>;

export type EditFocus = 'title' | 'upc' | 'notes';

interface ReleaseDialogState {
    creating: boolean;
    rescheduling: ReleaseTarget | null;
    retyping: ReleaseTarget | null;
    editing: { release: EditTarget; focus: EditFocus } | null;
}

const state = reactive<ReleaseDialogState>({ creating: false, rescheduling: null, retyping: null, editing: null });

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
        edit: (release: EditTarget, focus: EditFocus = 'title'): void => {
            state.editing = {
                release: { id: release.id, title: release.title, upc: release.upc, notes: release.notes, tone: release.tone },
                focus,
            };
        },
    };
}
