import { reactive } from 'vue';
import type { NextShootView, PostView, PromotedSongView, PromotionPhase } from '../../../contract/views';

interface PublishingDialogsState {
    editing: PostView | null;
    phase: PromotionPhase | null;
    moving: PostView | null;
    swapping: PostView | null;
    replacing: PostView | null;
    adding: boolean;
    addingSeriesId: string | null;
    promoting: boolean;
    promoteSongId: string | null;
    stopping: PromotedSongView | null;
    shooting: NextShootView | null;
}

const state = reactive<PublishingDialogsState>({
    editing: null,
    phase: null,
    moving: null,
    swapping: null,
    replacing: null,
    adding: false,
    addingSeriesId: null,
    promoting: false,
    promoteSongId: null,
    stopping: null,
    shooting: null,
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
        swap: (post: PostView): void => {
            state.swapping = post;
        },
        replaceSeries: (post: PostView): void => {
            state.replacing = post;
        },
        add: (seriesId: string | null = null): void => {
            state.addingSeriesId = seriesId;
            state.adding = true;
        },
        promote: (songId: string | null = null): void => {
            state.promoteSongId = songId;
            state.promoting = true;
        },
        stopOn: (song: PromotedSongView): void => {
            state.stopping = song;
        },
        markShot: (shoot: NextShootView): void => {
            state.shooting = shoot;
        },
    };
}
