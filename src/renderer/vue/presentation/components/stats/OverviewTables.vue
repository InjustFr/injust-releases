<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { DayString, StatChangeView, StatOverviewView, StatSummaryView } from '../../../../../contract/views';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import StatTableFrame from './StatTableFrame.vue';

defineProps<{ overview: StatOverviewView; today: DayString }>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const sides = (entry: StatOverviewView['social'][number]): StatSummaryView[] => [entry.now, entry.previous];
const followed = (spotify: NonNullable<StatOverviewView['spotify']>): [string, StatChangeView][] => [
    ['monthlyListeners', spotify.monthlyListeners],
    ['followers', spotify.followers],
];
</script>

<template>
    <div class="overview">
        <StatTableFrame
            v-for="entry in overview.social"
            :key="entry.source"
            :label="t('stats.overview.label', { source: text.sourceName(entry.source) })"
        >
            <caption>
                {{
                    t('stats.overview.caption', { source: text.sourceName(entry.source), day: format.day(entry.asOf, today) })
                }}
            </caption>
            <thead>
                <tr>
                    <th scope="col">{{ t('stats.col.figure') }}</th>
                    <th scope="col">{{ t('stats.col.recent') }}</th>
                    <th scope="col">{{ t('stats.col.previous') }}</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <th scope="row">{{ t('stats.overview.videos') }}</th>
                    <td v-for="(side, index) in sides(entry)" :key="index">{{ text.cell(side.videos) }}</td>
                </tr>
                <tr>
                    <th scope="row">{{ t('stats.col.medianViews') }}</th>
                    <td v-for="(side, index) in sides(entry)" :key="index">
                        {{ text.cell(side.views.median) }}
                        <span class="stat-note">{{ text.videos(side.views.videos) }}</span>
                    </td>
                </tr>
                <tr>
                    <th scope="row">{{ t('stats.col.engagement') }}</th>
                    <td v-for="(side, index) in sides(entry)" :key="index">
                        {{ text.rate(side.engagement.rate) }}
                        <span class="stat-note">{{ text.videos(side.engagement.videos) }}</span>
                    </td>
                </tr>
                <tr v-if="entry.now.sharesPer100 !== null">
                    <th scope="row">{{ t('stats.col.sharesPer100') }}</th>
                    <td v-for="(side, index) in sides(entry)" :key="index">
                        {{ text.decimal(side.sharesPer100?.rate) }}
                        <span class="stat-note">{{ text.videos(side.sharesPer100?.videos ?? 0) }}</span>
                    </td>
                </tr>
            </tbody>
        </StatTableFrame>

        <StatTableFrame v-if="overview.spotify !== null" :label="t('stats.overview.label', { source: text.sourceName('spotify') })">
            <caption>
                {{
                    t('stats.overview.caption', { source: text.sourceName('spotify'), day: format.day(overview.spotify.asOf, today) })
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
                <tr>
                    <th scope="row">{{ t('stats.col.streams') }}</th>
                    <td>
                        {{ text.cell(overview.spotify.streams.now) }}
                        <span class="stat-note">{{ t('stats.overview.days', { n: overview.spotify.streams.nowDays }) }}</span>
                    </td>
                    <td>
                        {{ text.cell(overview.spotify.streams.previous) }}
                        <span class="stat-note">{{ t('stats.overview.days', { n: overview.spotify.streams.previousDays }) }}</span>
                    </td>
                    <td>{{ text.change(overview.spotify.streams) }}</td>
                </tr>
                <tr v-for="[key, figure] in followed(overview.spotify)" :key="key">
                    <th scope="row">{{ t(`stats.daily.metric.${key}`) }}</th>
                    <td>{{ text.cell(figure.now) }}</td>
                    <td>{{ text.cell(figure.previous) }}</td>
                    <td>{{ text.change(figure) }}</td>
                </tr>
            </tbody>
        </StatTableFrame>
    </div>
</template>

<style scoped>
.overview {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-5) var(--space-7);
}
</style>
