<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ArrowDown, ArrowUp } from '@lucide/vue';
import type { DayString, StatSource, StatVideoView } from '../../../../../contract/views';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import { STAT_SOURCES } from '../../../domain/stats/figures';
import {
    filterVideos,
    nextSort,
    ownColumns,
    sortVideos,
    TEXT_COLUMNS,
    videoOptions,
    VIDEOS_PAGE,
    type VideoColumn,
    type VideoSort,
} from '../../../domain/stats/videos';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import StatTableFrame from './StatTableFrame.vue';

const props = defineProps<{
    videos: readonly StatVideoView[];
    coverage: readonly { source: StatSource; asOf: DayString }[];
    today: DayString;
}>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const source = ref<StatSource | null>(null);
const series = ref<string | null>(null);
const song = ref<string | null>(null);
const sort = ref<VideoSort>({ column: 'day', descending: true });
const shown = ref(VIDEOS_PAGE);
const countLine = ref<HTMLElement | null>(null);

watch([source, series, song], () => {
    shown.value = VIDEOS_PAGE;
});

const sources = computed(() => [
    { value: null, label: t('stats.videosTable.allPlatforms') },
    ...STAT_SOURCES.filter((value) => props.videos.some((video) => video.source === value)).map((value) => ({
        value,
        label: text.sourceName(value),
    })),
]);
const seriesOptions = computed(() => [
    { value: null, label: t('stats.videosTable.allSeries') },
    ...videoOptions(props.videos, 'series').map((option) => ({ value: option.value, label: option.label ?? t('stats.bySeries.none') })),
]);
const songOptions = computed(() => [
    { value: null, label: t('stats.videosTable.allSongs') },
    ...videoOptions(props.videos, 'song').map((option) => ({ value: option.value, label: option.label ?? t('stats.videosTable.noSong') })),
]);

const filtered = computed(() => filterVideos(props.videos, { source: source.value, series: series.value, song: song.value }));
const own = computed(() => ownColumns(filtered.value));
const hasShares = computed(() => filtered.value.some((video) => video.source === 'instagram'));
const columns = computed<VideoColumn[]>(() => [
    'day',
    'song',
    'series',
    'platform',
    'views',
    'engagement',
    ...(hasShares.value ? (['sharesPer100'] as const) : []),
    ...own.value,
]);
const sorted = computed(() => sortVideos(filtered.value, sort.value));
const rows = computed(() => sorted.value.slice(0, shown.value));

async function showMore(): Promise<void> {
    shown.value += VIDEOS_PAGE;
    if (shown.value >= filtered.value.length) {
        await nextTick();
        countLine.value?.focus();
    }
}

const textClass = (column: VideoColumn): string | undefined => (TEXT_COLUMNS.includes(column) ? 'stat-text' : undefined);

const ariaSort = (column: VideoColumn): 'ascending' | 'descending' | 'none' => {
    if (sort.value.column !== column) {
        return 'none';
    }
    return sort.value.descending ? 'descending' : 'ascending';
};
</script>

<template>
    <div class="videos">
        <p class="videos__count">
            {{
                t('stats.coverageLine', {
                    list: text.coverageText(
                        coverage.map((entry) => ({ source: entry.source, day: entry.asOf })),
                        today,
                    ),
                })
            }}
        </p>
        <div class="videos__filters">
            <BaseSelect v-model="source" :options="sources" :label="t('stats.col.platform')" />
            <BaseSelect v-model="series" :options="seriesOptions" :label="t('stats.col.series')" />
            <BaseSelect v-model="song" :options="songOptions" :label="t('stats.col.song')" />
        </div>
        <p v-if="filtered.length === 0" class="videos__count">{{ t('stats.videosTable.none') }}</p>
        <StatTableFrame v-else :label="t('stats.videosTable.title')">
            <thead>
                <tr>
                    <th v-for="column in columns" :key="column" scope="col" :class="textClass(column)" :aria-sort="ariaSort(column)">
                        <button type="button" class="videos__sort" @click="sort = nextSort(sort, column)">
                            {{ t(`stats.col.${column}`) }}
                            <component
                                :is="sort.descending ? ArrowDown : ArrowUp"
                                v-if="sort.column === column"
                                class="videos__arrow"
                                aria-hidden="true"
                            />
                        </button>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="video in rows" :key="video.id">
                    <td>{{ video.day === null ? '—' : format.day(video.day, today) }}</td>
                    <td class="stat-text">{{ video.song?.title ?? '—' }}</td>
                    <td class="stat-text">{{ video.series?.name ?? '—' }}</td>
                    <td class="stat-text">{{ text.sourceName(video.source) }}</td>
                    <td>{{ text.cell(video.metrics.views) }}</td>
                    <td>{{ text.rate(video.engagement) }}</td>
                    <td v-if="hasShares">{{ text.decimal(video.sharesPer100) }}</td>
                    <td v-for="key in own" :key="key">{{ text.cell(video.metrics[key], key) }}</td>
                </tr>
            </tbody>
        </StatTableFrame>
        <div class="videos__foot">
            <p ref="countLine" class="videos__count tnum" tabindex="-1" aria-live="polite">
                {{ t('stats.videosTable.shown', { n: format.number(rows.length), total: format.number(filtered.length) }) }}
            </p>
            <BaseButton v-if="rows.length < filtered.length" size="compact" @click="showMore">{{ t('stats.videosTable.more') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.videos {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
}

.videos__filters,
.videos__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
}

.videos__sort {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
}

.videos__sort:hover {
    color: var(--color-ink);
    text-decoration: underline;
}

.videos__sort:active {
    background: var(--color-selected);
}

.videos__arrow {
    width: 0.875rem;
    height: 0.875rem;
}

.videos__count {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}
</style>
