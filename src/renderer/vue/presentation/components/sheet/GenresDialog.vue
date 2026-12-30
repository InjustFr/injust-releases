<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useSheetActions } from '../../../application/useSheetActions';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { GENRE_MAX } from '../../../domain/forms/limits';
import { genreOptions } from '../../../domain/sheet/genres';

const { t } = useI18n();
const actions = useSheetActions();
const dialogs = useSheetDialogs();
const formId = useId();

const primary = ref<string | null>(null);
const secondary = ref<string | null>(null);
const saving = ref(false);
const fields = useFieldErrors<'genre' | 'subgenre'>((error) =>
    error.type === 'release.subgenre_without_genre' || error.type === 'release.same_genres' ? 'subgenre' : null,
);

const target = computed(() => dialogs.state.genres);
const open = computed({
    get: () => target.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.genres = null;
        }
    },
});

watch(
    target,
    (current) => {
        fields.clear();
        primary.value = current?.genres.primary ?? null;
        secondary.value = current?.genres.secondary ?? null;
    },
    { immediate: true },
);

const options = computed(() => genreOptions([primary.value, secondary.value]));
const custom = (text: string): string => t('sheet.genres.custom', { text });

async function save(): Promise<void> {
    const current = target.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await actions.saveGenres(
            current,
            { primary: primary.value, secondary: secondary.value },
            () => {
                dialogs.state.genres = null;
            },
            fields.capture,
        );
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('sheet.genres.title', { release: target?.title ?? '' })">
        <form :id="formId" class="genres-dialog" novalidate @submit.prevent="save">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('sheet.genres.primary')" :error="fields.of('genre')">
                <BaseCombobox
                    :id="id"
                    v-model="primary"
                    :options="options"
                    :label="t('sheet.genres.primary')"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="GENRE_MAX"
                    :custom="custom"
                    field="genre"
                />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('sheet.genres.secondary')"
                :error="fields.of('subgenre')"
                :hint="t('sheet.genres.help')"
            >
                <BaseCombobox
                    :id="id"
                    v-model="secondary"
                    :options="options"
                    :label="t('sheet.genres.secondary')"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="GENRE_MAX"
                    :custom="custom"
                    field="subgenre"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('common.save') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.genres-dialog {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}
</style>
