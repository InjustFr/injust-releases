import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useToast } from './useToast';

export type Capture = (error: unknown) => boolean;

export function useSubmit() {
    const { t } = useI18n();
    const toast = useToast();
    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };
    const submit = async (capture: Capture, run: () => Promise<void>): Promise<boolean> => {
        try {
            await run();
            return true;
        } catch (error) {
            if (!capture(error)) {
                fail(error);
            }
            return false;
        }
    };
    return { fail, submit };
}

export function useBusyOpening(opening: () => object | null) {
    const sender = shallowRef<object | null>(null);
    const busy = computed(() => sender.value !== null && sender.value === opening());
    async function during(run: () => Promise<void>): Promise<void> {
        const mine = opening();
        sender.value = mine;
        try {
            await run();
        } finally {
            if (sender.value === mine) {
                sender.value = null;
            }
        }
    }
    return { busy, during };
}
