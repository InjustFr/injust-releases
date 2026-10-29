import { reactive } from 'vue';
import type { PostView, PromotedSongView, PromotionPhase } from '../../../contract/views';

interface PublishingDialogsState {
    editing: PostView | null;
    phase: PromotionPhase | null;
    moving: PostView | null;
    adding: boolean;
    promoting: boolean;
    promoteSongId: string | null;
    stopping: PromotedSongView | null;
    shooting: boolean;
}

const state = reactive<PublishingDialogsState>({
    editing: null,
    phase: null,
    moving: null,
    adding: false,
    promoting: false,
    promoteSongId: null,
    stopping: null,
    shooting: false,
});

export function usePublishingDialogs() {
    return {
        state,
        edit: (post: PostView, phase: PromotionPhase | null): void => {
            state.phase = phase;
            state.editing = post;
        },
        move: (post: PostView): void => {
            state.moving = post;
        },
        add: (): void => {
            state.adding = true;
        },
        promote: (songId: string | null = null): void => {
            state.promoteSongId = songId;
            state.promoting = true;
        },
        stopOn: (song: PromotedSongView): void => {
            state.stopping = song;
        },
        markShot: (): void => {
            state.shooting = true;
        },
    };
}
