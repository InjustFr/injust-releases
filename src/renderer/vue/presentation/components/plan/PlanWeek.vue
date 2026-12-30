<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import PlanGutter from './PlanGutter.vue';
import PlanStepRow from './PlanStepRow.vue';
import TodayRule from './TodayRule.vue';
import { offsetLabel } from '../../../domain/plan/offsets';
import type { PlanWeek } from '../../../domain/plan/weeks';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{
    week: PlanWeek;
    releaseOn: DayString | null;
    today: DayString;
    todayText: string | null;
    focusId: string | null;
}>();

const emit = defineEmits<{ focused: [id: string] }>();

const { t } = useI18n();
const format = useDayFormat();

const offsetDays = computed(() => props.week.index * 7);
const empty = computed(() => props.week.steps.length === 0 && props.week.todayAt === null);
const releaseDay = computed(() => props.week.releaseDay);
const label = computed(() => {
    const offset = offsetLabel(offsetDays.value);
    const name = t(offset.key, { n: offset.n });
    return props.week.end === null
        ? t('plan.weekAriaNoDate', { offset: name })
        : t('plan.weekAria', { day: format.value.day(props.week.end, props.today), offset: name });
});
const releaseHeader = computed(() => {
    if (props.releaseOn === null) {
        return t('plan.releaseDayNoDate');
    }
    const longDate = format.value.longDate(props.releaseOn);
    return props.releaseOn === props.today ? t('plan.releaseDayToday', { longDate }) : t('plan.releaseDay', { longDate });
});
</script>

<template>
    <section
        :class="['plan-week', { 'plan-week--thin': empty && releaseDay === null, 'plan-week--release': releaseDay !== null }]"
        :aria-label="label"
        :data-week="week.index"
    >
        <div v-if="releaseDay === null || week.steps.length > 0 || week.todayAt !== null" class="plan-week__grid">
            <PlanGutter
                :offset-days="releaseDay === null ? offsetDays : null"
                :day="releaseDay === null ? week.end : null"
                :today="today"
            />
            <div class="plan-week__rows">
                <template v-for="(step, index) in week.steps" :key="step.id">
                    <TodayRule v-if="week.todayAt === index && todayText !== null" :text="todayText" />
                    <PlanStepRow
                        :step="step"
                        :week-end="releaseDay === null ? week.end : null"
                        :focusable="focusId === step.id"
                        @focused="emit('focused', step.id)"
                    />
                </template>
                <TodayRule v-if="week.todayAt === week.steps.length && todayText !== null" :text="todayText" />
                <p v-if="empty" class="visually-hidden">{{ t('plan.emptyWeek') }}</p>
            </div>
        </div>
        <div v-if="releaseDay !== null" class="plan-week__day surface-inverse">
            <PlanGutter :offset-days="0" :today="today" />
            <div class="plan-week__rows">
                <p class="plan-week__header">{{ releaseHeader }}</p>
                <PlanStepRow
                    v-for="step in releaseDay"
                    :key="step.id"
                    :step="step"
                    :week-end="week.end"
                    :focusable="focusId === step.id"
                    @focused="emit('focused', step.id)"
                />
            </div>
        </div>
    </section>
</template>

<style scoped>
.plan-week {
    border-bottom: var(--rule-friday) solid var(--color-ink);
}

.plan-week--release {
    border-bottom: none;
}

.plan-week__grid,
.plan-week__day {
    display: grid;
    grid-template-columns: var(--gutter-week) minmax(0, 1fr);
}

.plan-week__rows {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-bottom: var(--space-1);
}

.plan-week__rows > :deep(.step-row + .step-row) {
    border-top: var(--rule) solid var(--color-rule);
}

.plan-week--thin .plan-week__grid :deep(.plan-gutter) {
    padding-top: var(--space-1);
    padding-bottom: var(--space-1);
}

.plan-week--thin .plan-week__rows {
    padding-bottom: 0;
}

.plan-week__day {
    padding: var(--space-3) 0;
    border-radius: var(--radius-print);
}

.plan-week__day :deep(.plan-gutter) {
    padding-top: 0;
}

.plan-week__header {
    padding-bottom: var(--space-1);
    font: 600 var(--text-lead) / 1.25 var(--font-sleeve);
}

@container main (max-width: 52rem) {
    .plan-week__grid,
    .plan-week__day {
        grid-template-columns: var(--gutter-week-narrow) minmax(0, 1fr);
    }
}
</style>
