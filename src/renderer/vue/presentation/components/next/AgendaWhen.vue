<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import { relativeDay } from '../../../domain/dates/days';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{ day: DayString; today: DayString; overdue: boolean }>();

const { t } = useI18n();
const format = useDayFormat();

const relative = computed(() => {
    const value = relativeDay(props.day, props.today, props.overdue);
    switch (value.kind) {
        case 'late':
            return t('common.daysLate', { n: value.days }, value.days);
        case 'today':
            return t('common.today');
        case 'tomorrow':
            return t('common.tomorrow');
        case 'yesterday':
            return t('common.yesterday');
        case 'in':
            return t('common.inDays', { n: value.days }, value.days);
    }
});
</script>

<template>
    <span class="agenda-when tnum">
        <span class="agenda-when__day">{{ format.day(day, today) }}</span>
        <span :class="['agenda-when__relative', { 'agenda-when__relative--late': overdue }]">{{ relative }}</span>
    </span>
</template>

<style scoped>
.agenda-when {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.agenda-when__relative {
    color: var(--color-muted);
}

.agenda-when__relative--late {
    color: var(--color-late);
    font-weight: 500;
}
</style>
