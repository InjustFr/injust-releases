<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import ReleaseDateHint from '../releases/ReleaseDateHint.vue';
import { useReleaseActions } from '../../../application/useReleaseActions';
import { useSongDialogs } from '../../../application/useSongDialogs';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { RELEASE_TITLE_MAX } from '../../../domain/forms/limits';

type Field = 'title' | 'releaseOn';

const { t } = useI18n();
const router = useRouter();
const formId = useId();
const actions = useReleaseActions();
const dialogs = useSongDialogs();

const title = ref('');
const releaseOn = ref<DayString | null>(null);
const saving = ref(false);
const fields = useFieldErrors<Field>((error) =>
    error.type === 'release.empty_title' ? 'title' : error.type === 'shared.invalid_day' ? 'releaseOn' : null,
);

const song = computed(() => dialogs.state.makingSingle);
const open = computed({
    get: () => song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.makingSingle = null;
        }
    },
});

watch(song, (current) => {
    if (current !== null) {
        title.value = current.title;
        releaseOn.value = null;
        fields.clear();
    }
});

async function submit(): Promise<void> {
    const current = song.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    const created = await actions.makeSingle({ songId: current.id, title: title.value, releaseOn: releaseOn.value }, fields.capture);
    if (created !== null) {
        open.value = false;
        await router.push(`/releases/${created}`);
    }
    saving.value = false;
}
</script>

<template>
    <BaseModal v-model:open="open" :title="song === null ? '' : t('songs.single.title', { title: song.title })">
        <form :id="formId" class="make-single" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.new.name')" :error="fields.of('title')">
                <TextInput :id="id" v-model="title" :invalid="invalid" :described-by="describedBy" :maxlength="RELEASE_TITLE_MAX" />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="`${t('release.new.date')} ${t('common.optional')}`"
                :error="fields.of('releaseOn')"
            >
                <BaseDatePicker :id="id" v-model="releaseOn" :invalid="invalid" :described-by="describedBy" clearable />
                <ReleaseDateHint :day="releaseOn" @use="releaseOn = $event" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('songs.single.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.make-single {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}
</style>
