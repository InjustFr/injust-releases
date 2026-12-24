<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatAllView, StatCombinedView } from '../../../../contract/views';
import { useDayFormat } from '../../composables/useDayFormat';
import { useStatText } from '../../composables/useStatText';
import BaseSelect from '../ui/BaseSelect.vue';
import MonthBars, { type MonthBar } from './MonthBars.vue';

type Figure = 'views' | 'interactions' | 'engagement' | 'videos';

const props = defineProps<{ all: StatAllView; today: DayString }>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const FIGURES: Readonly<Record<Figure, { label: string; of: (entry: StatCombinedView) => number | null }>> = {
    views: { label: 'stats.all.totalViews', of: (entry) => entry.views.total },
    interactions: { label: 'stats.all.interactions', of: (entry) => entry.interactions.total },
    engagement: { label: 'stats.col.engagement', of: (entry) => entry.engagement.rate },
    videos: { label: 'stats.overview.videos', of: (entry) => entry.videos },
};

const figure = ref<Figure>('views');
const figures = computed(() => (Object.keys(FIGURES) as Figure[]).map((value) => ({ value, label: t(FIGURES[value].label) })));
const figureName = computed(() => t(FIGURES[figure.value].label));
const word = (value: number | null): string => (figure.value === 'engagement' ? text.rate(value) : text.cell(value));
const actionsOnly = computed(() => figure.value === 'interactions' || figure.value === 'engagement');

const bars = computed<MonthBar[]>(() =>
    props.all.months.map((month) => {
        const name = format.value.monthYear(`${month.month}-01`);
        const value = FIGURES[figure.value].of(month.total);
        const parts = month.parts
            .filter((part) => !actionsOnly.value || part.source !== 'youtube_shorts')
            .map((part) => t('stats.all.part', { source: text.sourceName(part.source), value: word(FIGURES[figure.value].of(part)) }));
        return {
            key: month.month,
            name,
            bar: value,
            dots: [],
            videos: month.total.videos,
            text: t('stats.all.point', { month: name, figure: figureName.value, value: word(value), parts: parts.join(', ') }),
        };
    }),
);

const caption = computed(() =>
    t('stats.all.monthsCaption', {
        list: text.coverageText(
            props.all.platforms.map((entry) => ({ source: entry.source, day: entry.asOf })),
            props.today,
        ),
    }),
);
</script>

<template>
    <MonthBars :caption="caption" :label="t('stats.all.chartLabel', { figure: figureName })" :bars="bars" :scale="word">
        <div>
            <BaseSelect v-model="figure" :options="figures" :label="t('stats.all.figure')" />
        </div>
    </MonthBars>
</template>
