<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatAllView } from '../../../../../contract/views';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import StatTableFrame from './StatTableFrame.vue';

const props = defineProps<{ all: StatAllView; today: DayString }>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const sides = computed(() => [props.all.now, props.all.previous]);

const caption = computed(() =>
    t('stats.all.caption', {
        list: text.coverageText(
            props.all.platforms.map((entry) => ({ source: entry.source, day: entry.asOf })),
            props.today,
        ),
    }),
);

const rows = computed(() => {
    const { now, previous } = props.all;
    return [
        {
            key: 'videos',
            label: t('stats.overview.videos'),
            cells: sides.value.map((side) => ({ value: text.cell(side.videos), videos: null })),
            change: text.change({ now: now.videos, previous: previous.videos }),
        },
        {
            key: 'views',
            label: t('stats.all.totalViews'),
            cells: sides.value.map((side) => ({ value: text.cell(side.views.total), videos: side.views.videos })),
            change: text.change({ now: now.views.total, previous: previous.views.total }),
        },
        {
            key: 'median',
            label: t('stats.col.medianViews'),
            cells: sides.value.map((side) => ({ value: text.cell(side.median), videos: side.views.videos })),
            change: text.change({ now: now.median, previous: previous.median }),
        },
        {
            key: 'interactions',
            label: t('stats.all.interactions'),
            cells: sides.value.map((side) => ({ value: text.cell(side.interactions.total), videos: side.interactions.videos })),
            change: text.change({ now: now.interactions.total, previous: previous.interactions.total }),
        },
        {
            key: 'engagement',
            label: t('stats.col.engagement'),
            cells: sides.value.map((side) => ({ value: text.rate(side.engagement.rate), videos: side.engagement.videos })),
            change: points(now.engagement.rate, previous.engagement.rate),
        },
    ];
});

function points(now: number | null, previous: number | null): string {
    if (now === null || previous === null) {
        return '—';
    }
    const difference = Math.round((now - previous) * 1000) / 10 || 0;
    return t('stats.all.points', { n: `${difference > 0 ? '+' : ''}${format.value.number(difference, 1)}` });
}
</script>

<template>
    <StatTableFrame :label="t('stats.all.label')">
        <caption>
            {{
                caption
            }}
        </caption>
        <thead>
            <tr>
                <th scope="col">{{ t('stats.col.figure') }}</th>
                <th scope="col">{{ t('stats.col.recent') }}</th>
                <th scope="col">{{ t('stats.col.previous') }}</th>
                <th scope="col">{{ t('stats.col.change') }}</th>
            </tr>
        </thead>
        <tbody>
            <tr v-for="row in rows" :key="row.key">
                <th scope="row">{{ row.label }}</th>
                <td v-for="(cell, index) in row.cells" :key="index">
                    {{ cell.value }}
                    <span v-if="cell.videos !== null" class="stat-note">{{ text.videos(cell.videos) }}</span>
                </td>
                <td>{{ row.change }}</td>
            </tr>
        </tbody>
    </StatTableFrame>
</template>
