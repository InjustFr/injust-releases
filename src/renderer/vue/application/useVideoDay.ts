import { useI18n } from 'vue-i18n';
import type { VideoDay } from '../domain/series/videos';
import { useDayFormat } from './useDayFormat';

export function useVideoDay(): (day: VideoDay, everyDays: number) => string {
    const { t } = useI18n();
    const format = useDayFormat();
    return ({ weekday, week, n }, everyDays) => {
        if (weekday === null) {
            return t('series.videos.dayOf', { n, of: everyDays });
        }
        const name = format.value.weekday(weekday);
        return week === null ? name : t('series.videos.weekDay', { weekday: name, week });
    };
}
