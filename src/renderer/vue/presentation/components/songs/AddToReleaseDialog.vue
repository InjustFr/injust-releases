<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { ApiError } from '../../../domain/errors/ApiError';
import { useApi } from '../../../application/useApi';
import { useSongDialogs } from '../../../application/useSongDialogs';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useSongDialogs();
const formId = useId();

const releases = ref<ReleaseSummaryView[]>([]);
const chosen = ref<string | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const song = computed(() => dialogs.state.addingToRelease);
const open = computed({
    get: () => song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.addingToRelease = null;
        }
    },
});

watch(song, async (current) => {
    chosen.value = null;
    error.value = null;
    if (current === null) {
        return;
    }
    try {
        const view = await api.get('list-releases', {});
        releases.value = view.releases.filter((release) => !current.on.includes(release.id));
    } catch {
        releases.value = [];
    }
});

const options = computed<ComboOption[]>(() =>
    releases.value.map((release) => ({
        value: release.id,
        label: t('songs.addTo.option', { title: release.title, type: t(`releases.types.${release.type}`) }),
    })),
);

async function submit(): Promise<void> {
    const current = song.value;
    const releaseId = chosen.value;
    if (current === null || releaseId === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        const release = await api.change('add-track', { releaseId, songId: current.id });
        open.value = false;
        toast.success(t('songs.add.doneToRelease', { title: current.title, release: release.title }));
    } catch (caught) {
        if (caught instanceof ApiError && caught.type !== 'shared.unexpected') {
            error.value = caught.message;
        } else {
            toast.failure(caught, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="song === null ? '' : t('songs.addTo.title', { title: song.title })">
        <form :id="formId" class="add-to-release" novalidate @submit.prevent="submit">
            <p v-if="releases.length === 0" class="add-to-release__none">{{ t('songs.addTo.none') }}</p>
            <FormField v-else v-slot="{ id, describedBy, invalid }" :label="t('songs.addTo.label')" :error="error">
                <BaseCombobox
                    :id="id"
                    v-model="chosen"
                    :options="options"
                    :label="t('songs.addTo.label')"
                    :placeholder="t('songs.addTo.placeholder')"
                    :empty="t('songs.addTo.empty')"
                    :invalid="invalid"
                    :described-by="describedBy"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="chosen === null">{{
                t('songs.addTo.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.add-to-release {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.add-to-release__none {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}
</style>
