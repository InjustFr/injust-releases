import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { ApiError } from '../domain/errors/ApiError';

export function useFieldErrors<F extends string>(fieldOf: (error: ApiError) => F | null) {
    const i18n = useI18n();
    const errors = shallowRef(new Map<F, string>());

    function clear(): void {
        errors.value = new Map();
    }

    function capture(error: unknown): boolean {
        if (!(error instanceof ApiError)) {
            return false;
        }
        if (error.type === 'validation') {
            const next = new Map<F, string>();
            for (const violation of error.violations) {
                const key = `validation.${violation.key}`;
                next.set(violation.path as F, i18n.te(key) ? i18n.t(key) : error.message);
            }
            errors.value = next;
            return next.size > 0;
        }
        const field = fieldOf(error);
        if (field === null) {
            return false;
        }
        errors.value = new Map([[field, error.message]]);
        return true;
    }

    return { errors, clear, capture, of: (field: F): string | null => errors.value.get(field) ?? null };
}
