<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import SeriesCadenceFields from './SeriesCadenceFields.vue';
import { addDays } from '../../../domain/dates/days';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSeriesActions } from '../../../application/useSeriesActions';
import { useSeriesDialogs } from '../../../application/useSeriesDialogs';
import { useToast } from '../../../application/useToast';
import { useToday } from '../../../application/useToday';

type Field = 'everyDays' | 'firstOn';

const { t } = useI18n();
const dialogs = useSeriesDialogs();
const actions = useSeriesActions();
const toast = useToast();
const today = useToday();
const formId = useId();
const fields = useFieldErrors<Field>((error) =>
    ['series.cadence_out_of_range', 'series.video_outside_cadence'].includes(error.type)
        ? 'everyDays'
        : error.type.startsWith('series.')
          ? 'firstOn'
          : null,
);

const everyDays = ref<number | null>(7);
const firstOn = ref<DayString | null>(null);
const saving = ref(false);

const request = computed(() => dialogs.state.day);
const open = computed({
    get: () => request.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.day = null;
        }
    },
});
const mode = computed(() => {
    const current = request.value;
    if (current === null || current.action === 'keep') {
        return 'keep';
    }
    return current.series.state === 'ended' ? 'startAgain' : 'resume';
});
const title = computed(() => t(`series.day.${mode.value}.title`, { name: request.value?.series.name ?? '' }));

watch(request, (current) => {
    fields.clear();
    if (current === null) {
        return;
    }
    everyDays.value = current.series.everyDays;
    firstOn.value = (current.action === 'keep' ? current.series.pilot?.keepOn : null) ?? addDays(today.value, 1);
});

async function submit(): Promise<void> {
    const current = request.value;
    if (current === null || everyDays.value === null || firstOn.value === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        if (current.action === 'keep') {
            await actions.keep(current.series, firstOn.value, everyDays.value);
        } else {
            await actions.resume(current.series, firstOn.value, everyDays.value);
        }
        open.value = false;
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title">
        <form :id="formId" class="series-day" novalidate @submit.prevent="submit">
            <p class="series-day__help">{{ t(`series.day.${mode}.help`) }}</p>
            <SeriesCadenceFields
                v-model:every-days="everyDays"
                v-model:first-on="firstOn"
                :every-error="fields.of('everyDays')"
                :day-error="fields.of('firstOn')"
                :day-label="t('series.day.field')"
            />
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton
                variant="primary"
                type="submit"
                :form="formId"
                :loading="saving"
                :disabled="everyDays === null || firstOn === null"
                >{{ t(`series.day.${mode}.submit`) }}</BaseButton
            >
        </template>
    </BaseModal>
</template>

<style scoped>
.series-day {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.series-day__help {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
