import { effectScope, reactive, ref, type EffectScope } from 'vue';
import type { PromotionReviewView, SongsView } from '../../../contract/views';
import { useApi } from './useApi';
import { useSubmit } from './useSubmit';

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

export function usePromotionReviewData() {
    const api = useApi();
    const { fail } = useSubmit();
    const review = usePromotionReview();
    const view = ref<PromotionReviewView | null>(null);
    const songs = ref<SongsView | null>(null);
    let scope: EffectScope | null = null;

    function follow(): void {
        scope?.stop();
        scope = null;
        const releaseId = state.releaseId;
        if (!state.open || releaseId === null) {
            return;
        }
        view.value = null;
        scope = effectScope();
        scope.run(() => {
            void api
                .load('show-promotion-review', { releaseId }, view, (error) => {
                    fail(error);
                    review.close();
                })
                .catch(() => undefined);
            void api.load('list-songs', {}, songs).catch(() => undefined);
        });
    }

    async function tickStep(stepId: string): Promise<void> {
        try {
            await api.change('set-step-status', { stepId, status: 'done' });
        } catch (error) {
            fail(error);
        }
    }

    return { view, songs, follow, tickStep };
}
