import { useI18n } from 'vue-i18n';
import type { DayString, PostView, StatChangeView, StatMetricKey, StatMetricsView, StatPeriod, StatSource } from '../../../contract/views';
import { figuresOf } from '../domain/stats/figures';
import { useDayFormat } from './useDayFormat';
import { kindNameKey } from '../domain/publishing/kinds';
import { postSeriesTitle } from '../domain/series/list';

export function useStatText() {
    const { t } = useI18n();
    const format = useDayFormat();

    const sourceName = (source: StatSource): string => t(`stats.source.${source}`);

    const number = (key: StatMetricKey, value: number): string => format.value.number(value, key === 'watch_hours' ? 1 : 0);

    function figures(metrics: StatMetricsView, keys: readonly StatMetricKey[]): string {
        return figuresOf(metrics, keys)
            .map((figure) => t(`stats.metric.${figure.key}`, { n: number(figure.key, figure.value) }, Math.round(figure.value)))
            .join(', ');
    }

    const cell = (value: number | null | undefined, key: StatMetricKey = 'views'): string =>
        value === null || value === undefined ? '—' : number(key, value);

    const rate = (value: number | null | undefined): string =>
        value === null || value === undefined ? '—' : format.value.percent(value * 100, 1);

    const decimal = (value: number | null | undefined): string =>
        value === null || value === undefined ? '—' : format.value.number(value, 1);

    function change({ now, previous }: StatChangeView): string {
        if (now === null || previous === null) {
            return '—';
        }
        const difference = now - previous;
        return `${difference > 0 ? '+' : ''}${format.value.number(difference)}`;
    }

    const videos = (n: number): string => t('stats.videos', { n: format.value.number(n) }, n);

    const kindName = (post: Pick<PostView, 'kind' | 'title'> & Partial<Pick<PostView, 'song' | 'series'>>): string =>
        post.title ?? postSeriesTitle(post) ?? t(kindNameKey(post.kind));

    function postText(post: PostView, today: DayString, withSong = true): string {
        const day = format.value.day(post.day, today);
        return post.song === null || !withSong
            ? t('stats.postLineNoSong', { kind: kindName(post), day })
            : t('stats.postLine', { kind: kindName(post), song: post.song.title, day });
    }

    const periodName = (period: StatPeriod): string => t(`stats.period.${period}`);
    const periodInline = (period: StatPeriod): string => t(`stats.periodInline.${period}`);

    function coverageText(known: readonly { source: StatSource; day: DayString }[], today: DayString): string {
        return format.value.list(
            known.map((entry) => t('stats.coverage', { source: sourceName(entry.source), day: format.value.day(entry.day, today) })),
        );
    }

    return { sourceName, figures, cell, rate, decimal, change, videos, kindName, postText, periodName, periodInline, coverageText };
}
