<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useSheetActions } from '../../../application/useSheetActions';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useToday } from '../../../application/useToday';

const { t } = useI18n();
const dialogs = useSheetDialogs();
const actions = useSheetActions();
const today = useToday();
const formId = useId();

const day = ref<DayString | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const target = computed(() => dialogs.state.declare);
const open = computed({
    get: () => target.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.declare = null;
        }
    },
});

watch(
    target,
    (current) => {
        error.value = null;
        day.value = current?.on ?? today.value;
    },
    { immediate: true },
);

async function submit(): Promise<void> {
    const current = target.value;
    if (current === null || day.value === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.declare(current.song, day.value, current.on);
        dialogs.state.declare = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('sheet.declare.title', { song: target?.song.title ?? '' })">
        <form :id="formId" class="declare-dialog" novalidate @submit.prevent="submit">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('sheet.declare.field')"
                :error="error"
                :hint="t('sheet.declare.help')"
            >
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('sheet.declare.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.declare-dialog {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
