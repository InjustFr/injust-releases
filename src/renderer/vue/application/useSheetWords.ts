import { computed, type ComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SheetWords } from '../domain/sheet/fields';
import { languageName } from '../domain/songs/languages';
import { useDayFormat } from './useDayFormat';

export function useSheetWords(): ComputedRef<SheetWords> {
    const { t, locale } = useI18n();
    const format = useDayFormat();
    return computed<SheetWords>(() => ({
        t: (key, params = {}, plural) => (plural === undefined ? t(key, params) : t(key, params, plural)),
        dayYear: (day) => format.value.dayYear(day),
        number: (value, digits) => format.value.number(value, digits),
        language: (code) => languageName(code, locale.value),
        list: (names) => format.value.list(names),
    }));
}
