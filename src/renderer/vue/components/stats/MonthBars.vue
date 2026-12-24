<script lang="ts">
export interface MonthBar {
    key: string;
    name: string;
    bar: number | null;
    dots: number[];
    videos: number;
    text: string;
}
</script>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useChartCursor } from '../../composables/useChartCursor';

const props = defineProps<{ caption: string; label: string; bars: MonthBar[]; scale: (value: number) => string }>();

const { t } = useI18n();

const BASE = 82;

const { active, pick, onKeydown } = useChartCursor(computed(() => props.bars.length));
const max = computed(() => Math.max(0, ...props.bars.flatMap((month) => [month.bar ?? 0, ...month.dots])));
const known = computed(() => props.bars.some((month) => month.bar !== null || month.dots.length > 0));
const slot = computed(() => 100 / props.bars.length);

const ends = computed(() => [...new Set([...props.bars.slice(0, 1), ...props.bars.slice(-1)])]);
const height = (value: number): number => (max.value === 0 ? 0 : (value / max.value) * BASE);
const at = (share: number): string => `${String(share)}%`;

const readout = computed(() => props.bars[active.value]?.text ?? '');
</script>

<template>
    <figure class="month-chart">
        <figcaption class="month-chart__caption">{{ caption }}</figcaption>
        <slot />
        <p v-if="known" class="month-chart__scale tnum" aria-hidden="true">{{ t('stats.progression.upTo', { n: scale(max) }) }}</p>
        <div class="month-chart__plot" role="group" tabindex="0" :aria-label="label" @keydown="onKeydown" @pointerleave="pick(null)">
            <svg class="month-chart__svg" aria-hidden="true">
                <g v-for="(month, index) in bars" :key="month.key" @pointerenter="pick(index)">
                    <rect
                        :class="['month-chart__hit', { 'month-chart__hit--active': index === active }]"
                        :x="at(index * slot)"
                        :width="at(slot)"
                        y="0"
                        height="100%"
                    />
                    <rect
                        v-if="month.bar !== null"
                        class="month-chart__bar"
                        :x="at((index + 0.5) * slot)"
                        :y="at(BASE - height(month.bar))"
                        :height="at(height(month.bar))"
                    />
                    <circle
                        v-for="(value, dot) in month.dots"
                        :key="dot"
                        class="month-chart__thin"
                        :cx="at((index + 0.5) * slot)"
                        :cy="at(BASE - height(value))"
                    />
                    <text class="month-chart__count" :x="at((index + 0.5) * slot)" y="97%">{{ month.videos }}</text>
                </g>
                <line class="month-chart__base" x1="0" x2="100%" :y1="at(BASE)" :y2="at(BASE)" />
            </svg>
        </div>
        <p class="month-chart__axis tnum" aria-hidden="true">
            <span v-for="month in ends" :key="month.key">{{ month.name }}</span>
        </p>
        <p class="month-chart__readout tnum" aria-live="polite">{{ readout }}</p>
        <div class="visually-hidden">
            <table>
                <caption>
                    {{
                        caption
                    }}
                </caption>
                <tbody>
                    <tr v-for="month in bars" :key="month.key">
                        <td>{{ month.text }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </figure>
</template>

<style scoped>
.month-chart {
    position: relative;
    display: flex;
    flex: 1 1 18rem;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    max-width: var(--measure);
    margin: 0;
}

.month-chart__caption {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.month-chart__scale,
.month-chart__axis {
    display: flex;
    justify-content: space-between;
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.4 var(--font-sleeve);
}

.month-chart__plot {
    height: 9rem;
}

.month-chart__svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
}

.month-chart__base {
    stroke: var(--color-rule-strong);
    stroke-width: var(--rule);
}

.month-chart__hit {
    fill: transparent;
}

.month-chart__plot:is(:hover, :focus) .month-chart__hit--active {
    fill: var(--color-hover);
}

.month-chart__bar {
    width: var(--space-4);
    rx: var(--radius-box);
    fill: var(--color-ink);
    transform: translateX(calc(-1 * var(--space-2)));
}

.month-chart__thin {
    r: 0.1875rem;
    fill: none;
    stroke: var(--color-muted);
    stroke-width: var(--rule);
}

.month-chart__count {
    fill: var(--color-muted);
    font: 400 var(--text-small) var(--font-sleeve);
    text-anchor: middle;
}

.month-chart__readout {
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}
</style>
