<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatMonthView, StatProgressionView } from '../../../../../contract/views';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import MonthBars, { type MonthBar } from './MonthBars.vue';

const props = defineProps<{ chart: StatProgressionView['months'][number]; today: DayString }>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

function point(month: StatMonthView, name: string): string {
    const params = { month: name, videos: text.videos(month.videos) };
    if (month.median !== null) {
        return t('stats.progression.monthPoint', { ...params, views: text.cell(month.median) });
    }
    if (month.videos === 0) {
        return t('stats.progression.monthEmpty', params);
    }
    return t('stats.progression.monthThin', { ...params, list: format.value.list(month.views.map((views) => text.cell(views))) });
}

const bars = computed<MonthBar[]>(() =>
    props.chart.months.map((month) => {
        const name = format.value.monthYear(`${month.month}-01`);
        return { key: month.month, name, bar: month.median, dots: month.views, videos: month.videos, text: point(month, name) };
    }),
);

const caption = computed(() =>
    t('stats.progression.monthsCaption', {
        source: text.sourceName(props.chart.source),
        day: format.value.day(props.chart.asOf, props.today),
    }),
);
</script>

<template>
    <MonthBars
        :caption="caption"
        :label="t('stats.progression.monthsLabel', { source: text.sourceName(chart.source) })"
        :bars="bars"
        :scale="text.cell"
    />
</template>
