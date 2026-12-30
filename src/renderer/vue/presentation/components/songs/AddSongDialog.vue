<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { AudioLines, X } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { useAddSong } from '../../../application/useAddSong';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { SONG_TITLE_MAX } from '../../../domain/forms/limits';

const props = withDefaults(defineProps<{ initialTitle?: string }>(), { initialTitle: '' });

const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();
const { releases, loadReleases, chooseRecording: chooseFile, add } = useAddSong();
const formId = useId();

const title = ref('');
const recording = ref<string | null>(null);
const releaseId = ref<string | null>(null);
const saving = ref(false);
const fields = useFieldErrors<'title'>((error) => (error.type === 'song.empty_title' ? 'title' : null));

watch(open, async (value) => {
    if (!value) {
        return;
    }
    title.value = props.initialTitle;
    recording.value = null;
    releaseId.value = null;
    fields.clear();
    await loadReleases();
});

const releaseOptions = computed<SelectOption<string | null>[]>(() => [
    { value: null, label: t('songs.add.noRelease') },
    ...releases.value.map((release) => ({ value: release.id, label: release.title })),
]);

const recordingName = computed(() => (recording.value === null ? null : recording.value.slice(recording.value.lastIndexOf('/') + 1)));

async function chooseRecording(): Promise<void> {
    const path = await chooseFile();
    if (path === null) {
        return;
    }
    recording.value = path;
    if (title.value.trim() === '') {
        const name = path.slice(path.lastIndexOf('/') + 1);
        const dot = name.lastIndexOf('.');
        title.value = dot > 0 ? name.slice(0, dot) : name;
    }
}

async function submit(): Promise<void> {
    if (saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await add(
            { title: title.value, releaseId: releaseId.value, recording: recording.value },
            () => {
                open.value = false;
            },
            fields.capture,
        );
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('songs.add.title')">
        <form :id="formId" class="add-song" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('songs.add.name')" :error="fields.of('title')">
                <TextInput :id="id" v-model="title" :invalid="invalid" :described-by="describedBy" :maxlength="SONG_TITLE_MAX" />
            </FormField>
            <FormField :label="`${t('songs.add.recording')} ${t('common.optional')}`" group>
                <div class="add-song__recording">
                    <span v-if="recordingName !== null" class="add-song__chip">
                        <AudioLines class="add-song__chip-icon" aria-hidden="true" />
                        <span class="add-song__chip-name">{{ recordingName }}</span>
                        <button type="button" class="add-song__chip-clear" :aria-label="t('ui.dismiss')" @click="recording = null">
                            <X class="add-song__chip-icon" aria-hidden="true" />
                        </button>
                    </span>
                    <BaseButton v-else @click="chooseRecording">{{ t('songs.add.chooseRecording') }}</BaseButton>
                </div>
            </FormField>
            <FormField v-if="releases.length > 0" v-slot="{ id }" :label="`${t('songs.add.release')} ${t('common.optional')}`">
                <BaseSelect :id="id" v-model="releaseId" :options="releaseOptions" :label="t('songs.add.release')" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('songs.add.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.add-song {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.add-song__recording {
    display: flex;
}

.add-song__chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 100%;
    height: var(--control-height);
    padding: 0 var(--space-1) 0 var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
}

.add-song__chip-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.add-song__chip-icon {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
}

.add-song__chip-clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-muted);
}

.add-song__chip-clear:hover {
    background: var(--color-hover);
}
</style>
