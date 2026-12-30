<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import NotesInput from '../ui/NotesInput.vue';
import TextInput from '../ui/TextInput.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import type { EditFocus, EditTarget } from '../../../application/useReleaseDialogs';
import { useToast } from '../../../application/useToast';
import { RELEASE_NOTES_MAX, RELEASE_TITLE_MAX, UPC_INPUT_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ target: { release: EditTarget; focus: EditFocus } | null }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const formId = useId();

const title = ref('');
const upc = ref('');
const notes = ref('');
const saving = ref(false);
const fields = useFieldErrors<'title' | 'upc' | 'notes'>((error) =>
    error.type === 'release.empty_title' ? 'title' : ['release.invalid_upc', 'release.duplicate_upc'].includes(error.type) ? 'upc' : null,
);

const open = computed({
    get: () => props.target !== null,
    set: (value: boolean) => {
        if (!value) {
            emit('close');
        }
    },
});

watch(
    () => props.target,
    (target) => {
        fields.clear();
        if (target === null) {
            return;
        }
        title.value = target.release.title;
        upc.value = target.release.upc ?? '';
        notes.value = target.release.notes ?? '';
    },
    { immediate: true },
);

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value);

async function save(): Promise<void> {
    const target = props.target;
    if (target === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        const updated = await api.change('edit-release', {
            id: target.release.id,
            title: title.value,
            upc: blankToNull(upc.value),
            notes: blankToNull(notes.value),
            tone: target.release.tone,
        });
        emit('close');
        toast.success(t('release.edit.saved', { title: updated.title }));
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
    <BaseModal v-model:open="open" :title="t('release.edit.title')" :focus="target === null ? null : `[data-field='${target.focus}']`">
        <form :id="formId" class="edit-release" novalidate @submit.prevent="save">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.edit.name')" :error="fields.of('title')">
                <TextInput
                    :id="id"
                    v-model="title"
                    data-field="title"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="RELEASE_TITLE_MAX"
                />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('release.edit.upc')"
                :error="fields.of('upc')"
                :hint="t('release.edit.upcHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="upc"
                    data-field="upc"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="UPC_INPUT_MAX"
                />
            </FormField>
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.edit.notes')" :error="fields.of('notes')">
                <NotesInput
                    :id="id"
                    v-model="notes"
                    data-field="notes"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="RELEASE_NOTES_MAX"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('release.edit.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.edit-release {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}
</style>
