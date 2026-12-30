import { computed, ref, type ComputedRef } from 'vue';
import type { DayString } from '../../../contract/views';
import { localToday } from '../domain/dates/days';

const current = ref<DayString | null>(null);

export function rememberToday(day: DayString): void {
    current.value = day;
}

export function useToday(): ComputedRef<DayString> {
    return computed(() => current.value ?? localToday());
}
