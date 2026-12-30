<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FileKind } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseNumberField from '../ui/BaseNumberField.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { isVersioned, kindsFor } from '../../../domain/files/kinds';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useLinkEditor } from '../../../application/useLinkEditor';
import { useToast } from '../../../application/useToast';
import { LINK_LABEL_MAX } from '../../../domain/forms/limits';

type Field = 'label' | 'kind' | 'version';

const VERSION_MAX = 999;

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const editor = useLinkEditor();
const formId = useId();

const label = ref('');
const kind = ref<FileKind>('other');
const version = ref<number | null>(null);
const saving = ref(false);
const fields = useFieldErrors<Field>((error) =>
    error.type === 'file.kind_not_allowed' ? 'kind' : error.type === 'file.invalid_version' ? 'version' : null,
);

const link = computed(() => editor.state.link);
const mode = computed(() => editor.state.mode);
const open = computed({
    get: () => link.value !== null,
    set: (value: boolean) => {
        if (!value) {
            editor.close();
        }
    },
});

watch(link, (current) => {
    fields.clear();
    if (current === null) {
        return;
    }
    label.value = current.label ?? '';
    kind.value = current.kind;
    version.value = current.version;
});

const kindOptions = computed<SelectOption<FileKind>[]>(() =>
    link.value === null ? [] : kindsFor(link.value.target.type).map((value) => ({ value, label: t(`files.kind.${value}`) })),
);

const title = computed(() => {
    const current = link.value;
    if (current === null) {
        return '';
    }
    return t(`files.editLink.${mode.value}`, { name: current.label ?? current.name });
});

async function save(): Promise<void> {
    const current = link.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    const nextLabel = label.value.trim() === '' ? null : label.value.trim();
    const nextVersion = isVersioned(kind.value) ? version.value : null;
    try {
        await api.change('edit-file-link', { linkId: current.id, label: nextLabel, kind: kind.value, version: nextVersion });
        open.value = false;
        if (mode.value === 'kind') {
            toast.success(t('files.kindChanged', { kind: t(`files.kind.${kind.value}`) }));
        } else if (mode.value === 'version') {
            toast.success(t('files.versionSet', { n: nextVersion ?? 0 }));
        } else {
            toast.success(t('files.renamed'));
        }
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
        <form :id="formId" class="edit-link" novalidate @submit.prevent="save">
            <FormField
                v-if="mode === 'rename'"
                v-slot="{ id, describedBy, invalid }"
                :label="t('files.labelField')"
                :error="fields.of('label')"
                :hint="t('files.renameHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="label"
                    :placeholder="link?.name"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="LINK_LABEL_MAX"
                />
            </FormField>
            <FormField
                v-else-if="mode === 'version'"
                v-slot="{ id, describedBy, invalid }"
                :label="t('files.version')"
                :error="fields.of('version')"
            >
                <BaseNumberField
                    :id="id"
                    v-model="version"
                    :min="1"
                    :max="VERSION_MAX"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :decrement-label="t('files.versionDown')"
                    :increment-label="t('files.versionUp')"
                />
            </FormField>
            <FormField v-else v-slot="{ id }" :label="t('files.kindField')" :error="fields.of('kind')">
                <BaseSelect :id="id" v-model="kind" :options="kindOptions" :label="t('files.kindField')" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('common.save') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.edit-link {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
