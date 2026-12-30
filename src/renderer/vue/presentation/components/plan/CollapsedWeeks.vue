<script setup lang="ts">
import { computed } from 'vue';
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import PlanGutter from './PlanGutter.vue';
import PlanWeek from './PlanWeek.vue';
import type { PlanWeek as Week } from '../../../domain/plan/weeks';

const props = defineProps<{
    weeks: Week[];
    releaseOn: DayString | null;
    today: DayString;
    todayText: string | null;
    focusId: string | null;
}>();

const emit = defineEmits<{ focused: [id: string] }>();

const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();

const first = computed(() => props.weeks[0] ?? null);
</script>

<template>
    <CollapsibleRoot v-model:open="open" class="collapsed-weeks">
        <div v-if="first !== null" :class="['collapsed-weeks__line', { 'collapsed-weeks__line--open': open }]">
            <PlanGutter :offset-days="first.index * 7" :day="first.end" :today="today" />
            <p class="collapsed-weeks__text">
                <span>{{ t('plan.collapsed', { n: weeks.length }, weeks.length) }}</span>
                <CollapsibleTrigger class="collapsed-weeks__toggle">{{ open ? t('common.hide') : t('common.show') }}</CollapsibleTrigger>
            </p>
        </div>
        <CollapsibleContent class="collapsed-weeks__content">
            <PlanWeek
                v-for="week in weeks"
                :key="week.index"
                :week="week"
                :release-on="releaseOn"
                :today="today"
                :today-text="todayText"
                :focus-id="focusId"
                @focused="emit('focused', $event)"
            />
        </CollapsibleContent>
    </CollapsibleRoot>
</template>

<style scoped>
.collapsed-weeks__line {
    display: grid;
    grid-template-columns: var(--gutter-week) minmax(0, 1fr);
    border-bottom: var(--rule-friday) solid var(--color-ink);
}

.collapsed-weeks__line--open {
    border-bottom: var(--rule) solid var(--color-rule);
}

.collapsed-weeks__text {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    padding: 0.75rem 0 var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.collapsed-weeks__toggle {
    padding: 0 var(--space-1);
    border: none;
    border-radius: var(--radius-tag);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.collapsed-weeks__toggle:hover {
    background: var(--color-hover);
}

.collapsed-weeks__content {
    overflow: hidden;
}

.collapsed-weeks__content[data-state='open'] {
    animation: collapsed-weeks-open var(--duration-ui) var(--ease-out);
}

.collapsed-weeks__content[data-state='closed'] {
    animation: collapsed-weeks-close var(--duration-ui) var(--ease-out);
}

@keyframes collapsed-weeks-open {
    from {
        height: 0;
        opacity: 0;
    }

    to {
        height: var(--reka-collapsible-content-height);
        opacity: 1;
    }
}

@keyframes collapsed-weeks-close {
    from {
        height: var(--reka-collapsible-content-height);
        opacity: 1;
    }

    to {
        height: 0;
        opacity: 0;
    }
}

@container main (max-width: 52rem) {
    .collapsed-weeks__line {
        grid-template-columns: var(--gutter-week-narrow) minmax(0, 1fr);
    }
}
</style>
