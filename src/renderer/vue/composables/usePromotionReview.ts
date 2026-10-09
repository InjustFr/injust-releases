import { reactive } from 'vue';

interface PromotionReviewState {
    open: boolean;
    releaseId: string | null;
}

const state = reactive<PromotionReviewState>({ open: false, releaseId: null });

export function usePromotionReview() {
    return {
        state,
        open: (releaseId: string): void => {
            state.releaseId = releaseId;
            state.open = true;
        },
        close: (): void => {
            state.open = false;
        },
    };
}
