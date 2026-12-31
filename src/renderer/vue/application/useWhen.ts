import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { localToday } from '../domain/dates/days';
import { useDayFormat } from './useDayFormat';
import { useSession } from './useSession';
import { useToday } from './useToday';

export function useWhen() {
    const session = useSession();
    const format = useDayFormat();
    const today = useToday();
    const { t } = useI18n();
    const timeFormat = computed(
        () => new Intl.DateTimeFormat(session.value?.language === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }),
    );
    const time = (instant: string): string => timeFormat.value.format(new Date(instant));

    function when(instant: string): string {
        const day = localToday(new Date(instant));
        return day === today.value
            ? t('settings.when.today', { time: time(instant) })
            : t('settings.when.on', { day: format.value.day(day, today.value), time: time(instant) });
    }

    return { time, when };
}
