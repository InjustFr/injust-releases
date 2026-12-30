<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import { offsetLabel } from '../../../domain/plan/offsets';
import { useDayFormat } from '../../../application/useDayFormat';

const props = withDefaults(defineProps<{ offsetDays: number | null; day?: DayString | null; today: DayString }>(), { day: null });

const { t } = useI18n();
const format = useDayFormat();

const offset = computed(() => {
    if (props.offsetDays === null) {
        return null;
    }
    const label = offsetLabel(props.offsetDays);
    return t(label.key, { n: label.n });
});
</script>

<template>
    <div class="plan-gutter tnum" aria-hidden="true">
        <span v-if="offset !== null" class="plan-gutter__offset">{{ offset }}</span>
        <span v-if="day !== null" class="plan-gutter__date">{{ format.day(day, today) }}</span>
    </div>
</template>

<style scoped>
.plan-gutter {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    padding: 0.625rem 0.75rem 0 0;
    text-align: right;
    white-space: nowrap;
}

.plan-gutter__offset {
    font: 600 var(--text-lead) / 1.25 var(--font-sleeve);
    letter-spacing: -0.005em;
}

.plan-gutter__date {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
