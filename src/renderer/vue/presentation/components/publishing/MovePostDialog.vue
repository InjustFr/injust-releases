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

const post = computed(() => dialogs.state.moving);
const shifts = computed(() => {
    const current = post.value;
    return (
        current !== null &&
        (current.status === 'todo' || current.status === 'in_progress') &&
        current.origin !== 'step' &&
        current.origin !== 'week' &&
        current.day >= today.value
    );
});
const open = computed({
    get: () => post.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.moving = null;
        }
    },
});

watch(post, (current) => {
    error.value = null;
    day.value = current?.day ?? null;
});

async function submit(): Promise<void> {
    const current = post.value;
    const chosen = day.value;
    if (current === null || chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.moveTo(current, chosen);
        dialogs.state.moving = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('publishing.move.title', { kind: post === null ? '' : actions.kindName(post) })">
        <form :id="formId" class="move-post" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.newDay')" :error="error">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
            <p v-if="shifts" class="move-post__hint">{{ t('publishing.move.hint') }}</p>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('publishing.submit.move')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.move-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.move-post__hint {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
    color: var(--color-muted);
}
</style>
