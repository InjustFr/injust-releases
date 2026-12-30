import { reactive } from 'vue';
import type { ClipTargetRequest } from '../../../contract/channels';
import type { ClipView, DayString } from '../../../contract/views';
import type { PickTarget } from '../domain/footage/pick';

export interface ClipImportRequest {
    target: ClipTargetRequest;
    label: string;
    folder: string | null;
    opened: number;
}

interface FootageDialogsState {
    tagging: readonly ClipView[] | null;
    markingUsed: readonly ClipView[] | null;
    picking: { target: PickTarget; day: DayString } | null;
    pickingPost: ClipView | null;
    importing: ClipImportRequest | null;
    choosingTarget: boolean;
}

const state = reactive<FootageDialogsState>({
    tagging: null,
    markingUsed: null,
    picking: null,
    pickingPost: null,
    importing: null,
    choosingTarget: false,
});

let opened = 0;

export function useFootageDialogs() {
    return {
        state,
        tag: (clips: readonly ClipView[]): void => {
            state.tagging = clips.length === 0 ? null : clips;
        },
        markUsed: (clips: readonly ClipView[]): void => {
            state.markingUsed = clips.length === 0 ? null : clips;
        },
        pick: (target: PickTarget, day: DayString): void => {
            state.picking = { target, day };
        },
        pickPost: (clip: ClipView): void => {
            state.pickingPost = clip;
        },
        importInto: (target: ClipTargetRequest, label: string, folder: string | null): void => {
            opened += 1;
            state.importing = { target, label, folder, opened };
        },
        chooseTarget: (): void => {
            state.choosingTarget = true;
        },
    };
}
