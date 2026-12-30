<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useClipActions } from '../../../application/useClipActions';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { useToday } from '../../../application/useToday';

const { t } = useI18n();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const today = useToday();
const formId = useId();

const day = ref<DayString | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const clips = computed(() => dialogs.state.markingUsed);
const open = computed({
    get: () => clips.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.markingUsed = null;
        }
    },
});

watch(clips, (current) => {
    error.value = null;
    day.value = current === null ? null : today.value;
});

const title = computed(() => {
    const current = clips.value ?? [];
    const [first] = current;
    return current.length === 1 && first !== undefined
        ? t('footage.used.title', { name: actions.nameOf(first) })
        : t('footage.used.titleMany', { n: current.length }, current.length);
});

async function submit(): Promise<void> {
    const current = clips.value;
    const chosen = day.value;
    if (current === null || chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.markUsed(current, chosen);
        dialogs.state.markingUsed = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title">
        <form :id="formId" class="mark-used" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('footage.used.field')" :hint="t('footage.used.help')" :error="error">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('footage.used.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.mark-used {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
