<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatMetricKey, StatPeriod, StatsView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import { STAT_PERIODS } from '../../../domain/stats/figures';
import type { Ink } from '../../../domain/songs/ink';
import { useStatText } from '../../../application/useStatText';

const props = defineProps<{ songs: StatsView['spotifySongs']; inks: ReadonlyMap<string, Ink> }>();

const { t } = useI18n();
const text = useStatText();

const COLUMNS: Readonly<Record<StatPeriod, readonly StatMetricKey[]>> = {
    '7day': ['streams', 'listeners', 'saves'],
    '28day': ['streams', 'listeners', 'saves'],
    '12months': ['streams', 'listeners', 'saves'],
    all: ['streams'],
    unknown: ['streams'],
};

const periods = computed(() =>
    STAT_PERIODS.filter((period) => props.songs.some((song) => song.periods.some((entry) => entry.period === period))),
);

const value = (row: StatsView['spotifySongs'][number], period: StatPeriod, key: StatMetricKey): string =>
    text.cell(row.periods.find((entry) => entry.period === period)?.metrics[key]);

const twice = (row: StatsView['spotifySongs'][number]): boolean => row.periods.some((entry) => entry.twice);
const inkOf = (id: string): Ink => props.inks.get(id) ?? { ink: 0, final: false };
</script>

<template>
    <div class="spotify-songs" role="region" :aria-label="t('stats.spotifySongs.title')" tabindex="0">
        <table class="spotify-songs__table tnum">
            <thead>
                <tr>
                    <td class="spotify-songs__corner" />
                    <th
                        v-for="period in periods"
                        :key="period"
                        scope="colgroup"
                        :colspan="COLUMNS[period].length"
                        class="spotify-songs__period"
                    >
                        {{ text.periodName(period) }}
                    </th>
                </tr>
                <tr>
                    <th scope="col" class="spotify-songs__head spotify-songs__head--song">{{ t('stats.col.song') }}</th>
                    <template v-for="period in periods" :key="period">
                        <th v-for="key in COLUMNS[period]" :key="key" scope="col" class="spotify-songs__head">
                            {{ t(`stats.col.${key}`) }}
                        </th>
                    </template>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in songs" :key="row.song?.id ?? row.label" class="spotify-songs__row">
                    <th scope="row" class="spotify-songs__song">
                        <InkedTitle v-if="row.song !== null" :ink="inkOf(row.song.id).ink" :final="inkOf(row.song.id).final">{{
                            row.song.title
                        }}</InkedTitle>
                        <span v-else class="spotify-songs__label">{{ row.label }}</span>
                        <span v-if="twice(row)" class="spotify-songs__twice">{{ t('stats.spotifySongs.twice') }}</span>
                    </th>
                    <template v-for="period in periods" :key="period">
                        <td v-for="key in COLUMNS[period]" :key="key" class="spotify-songs__cell">{{ value(row, period, key) }}</td>
                    </template>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<style scoped>
.spotify-songs {
    max-width: 100%;
    overflow-x: auto;
}

.spotify-songs:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.spotify-songs__table {
    border-collapse: collapse;
}

.spotify-songs__period {
    padding: 0 0 var(--space-1) var(--space-4);
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.spotify-songs__head {
    padding: 0 0 var(--space-1) var(--space-4);
    border-bottom: var(--rule) solid var(--color-rule);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.spotify-songs__head--song {
    padding-left: 0;
    text-align: left;
}

.spotify-songs__row {
    border-bottom: var(--rule) solid var(--color-rule);
}

.spotify-songs__song {
    display: flex;
    flex-direction: column;
    min-width: 10rem;
    max-width: 22rem;
    padding: var(--space-2) 0;
    font: 500 var(--text-ui) / 1.35 var(--font-sleeve);
    text-align: left;
    overflow-wrap: anywhere;
}

.spotify-songs__label {
    color: var(--color-muted);
}

.spotify-songs__twice {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.45 var(--font-notes);
}

.spotify-songs__cell {
    padding: var(--space-2) 0 var(--space-2) var(--space-4);
    font: 400 var(--text-ui) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}
</style>
