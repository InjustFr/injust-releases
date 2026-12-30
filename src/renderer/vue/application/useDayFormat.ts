import { computed, type ComputedRef } from 'vue';
import { createDayFormat, type DayFormat } from '../domain/dates/days';
import { useSession } from './useSession';

const cache = new Map<string, DayFormat>();

export function useDayFormat(): ComputedRef<DayFormat> {
    const session = useSession();
    return computed(() => {
        const language = session.value?.language ?? 'en';
        const known = cache.get(language);
        if (known !== undefined) {
            return known;
        }
        const created = createDayFormat(language);
        cache.set(language, created);
        return created;
    });
}
