<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatProgressionView } from '../../../../../contract/views';
import { useChartCursor } from '../../composables/useChartCursor';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import {
    DAILY_METRICS,
    DAILY_RANGES,
    dailyPath,
    dailyPoints,
    dailySummary,
    type DailyMetric,
    type DailyRange,
} from '../../../domain/stats/daily';
import BaseSelect from '../ui/BaseSelect.vue';

const props = defineProps<{ spotify: NonNullable<StatProgressionView['spotify']>; today: DayString }>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const metric = ref<DailyMetric>('streams');
const range = ref<DailyRange>('90');

const points = computed(() => dailyPoints(props.spotify.days, props.spotify.asOf, metric.value, range.value));
const summary = computed(() => dailySummary(points.value));
const max = computed(() => summary.value.max ?? 0);
const path = computed(() => dailyPath(points.value, max.value));
const span = computed(() => Math.max(1, points.value.length - 1));
const { active, pick, onKeydown } = useChartCursor(computed(() => points.value.length));
watch(range, () => {
    pick(null);
});

const releases = computed(() => {
    const index = new Map(points.value.map((point, at) => [point.day, at]));
    return props.spotify.releases.flatMap((release) => {
        const at = index.get(release.day);
        return at === undefined ? [] : [{ ...release, at }];
    });
});

const at = (index: number): string => `${String((index / span.value) * 100)}%`;
const height = (value: number): string => `${String(max.value === 0 ? 100 : 100 - (value / max.value) * 100)}%`;
const dayName = (day: DayString): string => format.value.day(day, props.today);
const metricName = computed(() => t(`stats.daily.metric.${metric.value}`));

const current = computed(() => points.value[active.value]);
const ends = computed(() => [...new Set([...points.value.slice(0, 1), ...points.value.slice(-1)])]);
const readout = computed(() => {
    const point = current.value;
    if (point === undefined) {
        return '';
    }
    const day = dayName(point.day);
    const value = point.value === null ? t('stats.daily.gap', { day }) : t('stats.daily.point', { day, value: text.cell(point.value) });
    const released = releases.value.filter((release) => release.day === point.day);
    return [value, ...released.map((release) => t('stats.daily.released', { title: release.title }))].join(' ');
});

const description = computed(() => {
    const first = points.value[0];
    const last = points.value.at(-1);
    if (first === undefined || last === undefined) {
        return '';
    }
    return t('stats.daily.summary', {
        figure: metricName.value,
        from: dayName(first.day),
        to: dayName(last.day),
        min: text.cell(summary.value.min),
        max: text.cell(summary.value.max),
        gaps: format.value.number(summary.value.gaps),
    });
});

const releaseLine = computed(() =>
    releases.value.length === 0
        ? null
        : t('stats.daily.releaseDays', {
              list: format.value.list(
                  releases.value.map((release) => t('stats.daily.release', { title: release.title, day: dayName(release.day) })),
              ),
          }),
);

const metrics = computed(() => DAILY_METRICS.map((value) => ({ value, label: t(`stats.daily.metric.${value}`) })));
const ranges = computed(() => DAILY_RANGES.map((value) => ({ value, label: t(`stats.daily.range.${value}`) })));

function onPointer(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    pick(Math.round(((event.clientX - box.left) / box.width) * span.value));
}
</script>

<template>
    <figure class="daily-chart">
        <figcaption class="daily-chart__caption">
            {{ t('stats.daily.caption', { day: dayName(spotify.asOf) }) }}
        </figcaption>
        <div class="daily-chart__controls">
            <BaseSelect v-model="metric" :options="metrics" :label="t('stats.daily.figure')" />
            <BaseSelect v-model="range" :options="ranges" :label="t('stats.daily.rangeLabel')" />
        </div>
        <p class="daily-chart__scale tnum" aria-hidden="true">{{ t('stats.progression.upTo', { n: text.cell(summary.max) }) }}</p>
        <div
            class="daily-chart__plot"
            role="group"
            tabindex="0"
            :aria-label="t('stats.daily.chartLabel', { figure: metricName })"
            aria-describedby="daily-chart-description"
            @keydown="onKeydown"
            @pointermove="onPointer"
            @pointerleave="pick(null)"
        >
            <svg class="daily-chart__svg" aria-hidden="true">
                <line class="daily-chart__base" x1="0" x2="100%" y1="100%" y2="100%" />
                <line
                    v-for="release in releases"
                    :key="`${release.day}-${release.title}`"
                    class="daily-chart__release"
                    :x1="at(release.at)"
                    :x2="at(release.at)"
                    y1="0"
                    y2="100%"
                />
                <svg width="100%" height="100%" :viewBox="`0 0 ${span} 100`" preserveAspectRatio="none" overflow="visible">
                    <path class="daily-chart__line" :d="path" />
                </svg>
                <template v-if="current !== undefined">
                    <line class="daily-chart__cursor" :x1="at(active)" :x2="at(active)" y1="0" y2="100%" />
                    <circle v-if="current.value !== null" class="daily-chart__dot" :cx="at(active)" :cy="height(current.value)" />
                </template>
            </svg>
        </div>
        <p class="daily-chart__axis tnum" aria-hidden="true">
            <span v-for="point in ends" :key="point.day">{{ dayName(point.day) }}</span>
        </p>
        <p class="daily-chart__readout tnum" aria-live="polite">{{ readout }}</p>
        <p v-if="releaseLine !== null" class="daily-chart__releases">{{ releaseLine }}</p>
        <p id="daily-chart-description" class="visually-hidden">{{ description }}</p>
    </figure>
</template>

<style scoped>
.daily-chart {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    margin: 0;
}

.daily-chart__caption {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.daily-chart__controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}

.daily-chart__scale,
.daily-chart__axis {
    display: flex;
    justify-content: space-between;
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.4 var(--font-sleeve);
}

.daily-chart__plot {
    height: 10rem;
}

.daily-chart__svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
}

.daily-chart__base,
.daily-chart__release,
.daily-chart__cursor {
    stroke: var(--color-rule-strong);
    stroke-width: var(--rule);
}

.daily-chart__release {
    stroke: var(--color-muted);
    stroke-dasharray: var(--space-1) var(--space-1);
}

.daily-chart__line {
    fill: none;
    stroke: var(--color-ink);
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: var(--rule-friday);
    vector-effect: non-scaling-stroke;
}

.daily-chart__dot {
    r: 0.25rem;
    fill: var(--color-ink);
    stroke: var(--color-bg);
    stroke-width: var(--rule-friday);
}

.daily-chart__readout {
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.daily-chart__releases {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}
</style>
