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
