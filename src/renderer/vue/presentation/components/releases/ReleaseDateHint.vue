<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { daysBetween, isDay, isFriday, suggestedFriday } from '../../../domain/dates/days';
import { useDayFormat } from '../../../application/useDayFormat';
import { useToday } from '../../../application/useToday';

const props = withDefaults(defineProps<{ day: DayString | null; pastKey?: string | null }>(), { pastKey: 'release.date.past' });

const emit = defineEmits<{ use: [day: DayString] }>();

const { t } = useI18n();
const format = useDayFormat();
const today = useToday();

const valid = computed(() => props.day !== null && isDay(props.day));
const friday = computed(() =>
    valid.value && props.day !== null && !isFriday(props.day) ? suggestedFriday(props.day, today.value, 'nearest') : null,
);
const past = computed(() => valid.value && props.day !== null && daysBetween(today.value, props.day) < 0);
</script>

<template>
    <div v-if="friday !== null || (past && pastKey !== null)" class="date-hint">
        <p v-if="friday !== null && day !== null" class="date-hint__line">
            <span>{{ t('release.date.notFriday', { weekday: format.weekday(day) }) }}</span>
            <BaseButton size="compact" @click="emit('use', friday)">{{
                t('release.date.useFriday', { day: format.day(friday, today) })
            }}</BaseButton>
        </p>
        <p v-if="past && pastKey !== null" class="date-hint__line">{{ t(pastKey) }}</p>
    </div>
</template>

<style scoped>
.date-hint {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.date-hint__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
