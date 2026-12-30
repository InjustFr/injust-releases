<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const page = useReleasePage();
const formId = useId();

const day = ref<DayString | null>(null);
const saving = ref(false);
const fields = useFieldErrors<'day'>((error) =>
    ['step.offset_out_of_range', 'step.needs_release_date', 'shared.invalid_day'].includes(error.type) ? 'day' : null,
);

const step = computed(() => page.stepById(page.dialogs.movingStep));
const name = computed(() => (step.value === null ? '' : page.stepTitle(step.value)));
const open = computed({
    get: () => step.value !== null,
    set: (value: boolean) => {
        if (!value) {
            page.dialogs.movingStep = null;
        }
    },
});

watch(
    () => page.dialogs.movingStep,
    () => {
        fields.clear();
        day.value = step.value?.deadline ?? null;
    },
);

async function submit(): Promise<void> {
    const current = step.value;
    const chosen = day.value;
    if (current === null || chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await api.change('move-plan-step', { stepId: current.id, deadline: chosen });
        page.dialogs.movingStep = null;
        toast.success(t('plan.move.done', { step: name.value, dayYear: format.value.dayYear(chosen) }));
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
    <BaseModal v-model:open="open" :title="t('plan.move.title', { step: name })">
        <form :id="formId" class="move-step" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('plan.move.field')" :error="fields.of('day')">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('plan.move.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.move-step {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
