<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { useToday } from '../../../application/useToday';

const { t } = useI18n();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const today = useToday();
const formId = useId();

const day = ref<DayString | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const song = computed(() => dialogs.state.stopping);
const open = computed({
    get: () => song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.stopping = null;
        }
    },
});

watch(song, (current) => {
    error.value = null;
    day.value = current?.stopsOn ?? today.value;
});

async function submit(): Promise<void> {
    const current = song.value;
    const chosen = day.value;
    if (current === null || chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.stop(current, chosen, today.value);
        dialogs.state.stopping = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('publishing.stopDialog.title', { song: song?.song.title ?? '' })">
        <form :id="formId" class="stop-promotion" novalidate @submit.prevent="submit">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('publishing.field.from')"
                :error="error"
                :hint="t('publishing.stopDialog.help')"
            >
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('publishing.stopDialog.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.stop-promotion {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
