<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useLibraryRoots } from '../../../application/useLibraryRoots';
import { useToast } from '../../../application/useToast';
import { middleTruncate } from '../../../domain/files/fileActions';
import { ROOT_NAME_MAX } from '../../../domain/forms/limits';

const { t } = useI18n();
const roots = useLibraryRoots();
const toast = useToast();
const formId = useId();

const name = ref('');
const saving = ref(false);
const fields = useFieldErrors<'name'>((error) => (error.type.startsWith('library.') && error.type.endsWith('_name') ? 'name' : null));

const open = computed({
    get: () => roots.state.open,
    set: (value: boolean) => {
        roots.state.open = value;
    },
});

const renaming = computed(() => roots.state.mode === 'rename');
const title = computed(() =>
    renaming.value ? t('library.nameDialog.renameTitle', { name: roots.state.root?.name ?? '' }) : t('library.nameDialog.title'),
);

watch(open, (value) => {
    if (value) {
        name.value = roots.state.name;
        fields.clear();
    }
});

async function submit(): Promise<void> {
    if (saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await roots.submit(name.value);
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
        <form :id="formId" class="root-name" novalidate @submit.prevent="submit">
            <p v-if="!renaming" class="root-name__path" :title="roots.state.path">{{ middleTruncate(roots.state.path, 64) }}</p>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('library.nameDialog.field')"
                :error="fields.of('name')"
                :hint="t('library.nameDialog.help')"
            >
                <TextInput :id="id" v-model="name" :invalid="invalid" :described-by="describedBy" :maxlength="ROOT_NAME_MAX" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{
                renaming ? t('library.nameDialog.renameSubmit') : t('library.nameDialog.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.root-name {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.root-name__path {
    overflow: hidden;
    color: var(--color-muted);
    font-size: var(--text-meta);
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
