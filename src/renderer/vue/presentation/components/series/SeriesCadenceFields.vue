<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseNumberField from '../ui/BaseNumberField.vue';
import FormField from '../ui/FormField.vue';
import { everyOf } from '../../../domain/series/cadence';
import { SERIES_EVERY_MAX, SERIES_EVERY_MIN } from '../../../domain/series/rules';
import { useDayFormat } from '../../../application/useDayFormat';

defineProps<{ everyError: string | null; dayError: string | null; dayLabel: string }>();

const everyDays = defineModel<number | null>('everyDays', { required: true });
const firstOn = defineModel<DayString | null>('firstOn', { required: true });

const { t } = useI18n();
const format = useDayFormat();

const readBack = computed(() => {
    if (everyDays.value === null || firstOn.value === null) {
        return null;
    }
    const every = everyOf(everyDays.value, firstOn.value);
    return every.key === 'series.every.days'
        ? t(every.key, { n: every.n }, every.n)
        : t(every.key, { weekday: format.value.weekday(every.day) });
});
</script>

<template>
    <div class="series-cadence">
        <FormField v-slot="{ id, describedBy, invalid }" :label="t('series.dialog.every')" :error="everyError" :hint="readBack">
            <BaseNumberField
                :id="id"
                v-model="everyDays"
                field="everyDays"
                :min="SERIES_EVERY_MIN"
                :max="SERIES_EVERY_MAX"
                :invalid="invalid"
                :described-by="describedBy"
                :suffix="t('series.dialog.days', { n: everyDays ?? 0 }, everyDays ?? 0)"
                :decrement-label="t('series.dialog.fewer')"
                :increment-label="t('series.dialog.more')"
            />
        </FormField>
        <FormField v-slot="{ id, describedBy, invalid }" :label="dayLabel" :error="dayError">
            <BaseDatePicker :id="id" v-model="firstOn" :invalid="invalid" :described-by="describedBy" />
        </FormField>
    </div>
</template>

<style scoped>
.series-cadence {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--space-4);
}
</style>
