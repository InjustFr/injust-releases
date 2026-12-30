<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseNumberField from '../ui/BaseNumberField.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { formatDuration } from '../../../domain/releases/durations';
import { KEY_CODES, TUNINGS, keyParts, maskDuration, normaliseIsrc, parseDuration } from '../../../domain/songs/traits';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSongDialogs } from '../../../application/useSongDialogs';
import { useToast } from '../../../application/useToast';
import { BPM_MAX, BPM_MIN, DURATION_INPUT_MAX, ISRC_LENGTH, SONG_TITLE_MAX, TUNING_MAX } from '../../../domain/forms/limits';

type Field = 'title' | 'bpm' | 'key' | 'tuning' | 'durationSeconds' | 'isrc';

const ERROR_FIELDS: Record<string, Field> = {
    'song.empty_title': 'title',
    'song.invalid_bpm': 'bpm',
    'song.unknown_key': 'key',
    'song.invalid_duration': 'durationSeconds',
    'song.invalid_isrc': 'isrc',
    'song.duplicate_isrc': 'isrc',
};

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useSongDialogs();
const formId = useId();

const title = ref('');
const bpm = ref<number | null>(null);
const key = ref<string | null>(null);
const tuning = ref<string | null>(null);
const duration = ref('');
const isrc = ref('');
const saving = ref(false);
const durationError = ref<string | null>(null);
const fields = useFieldErrors<Field>((error) => ERROR_FIELDS[error.type] ?? null);

const song = computed(() => dialogs.state.editing);
const open = computed({
    get: () => song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.editing = null;
        }
    },
});

watch(
    song,
    (current) => {
        fields.clear();
        durationError.value = null;
        if (current === null) {
            return;
        }
        title.value = current.title;
        bpm.value = current.bpm;
        key.value = current.key;
        tuning.value = current.tuning;
        duration.value = current.durationSeconds === null ? '' : formatDuration(current.durationSeconds);
        isrc.value = current.isrc ?? '';
    },
    { immediate: true },
);

watch(duration, (value) => {
    const masked = maskDuration(value);
    if (masked !== value) {
        duration.value = masked;
    }
});

watch(isrc, (value) => {
    const upper = value.toUpperCase();
    if (upper !== value) {
        isrc.value = upper;
    }
});

const keyName = (code: string): string => {
    const parts = keyParts(code);
    return parts === null ? code : t('keys.pattern', { tonic: t(`keys.tonic.${parts.tonic}`), mode: t(`keys.mode.${parts.mode}`) });
};

const keyOptions = computed<ComboOption[]>(() => [
    { value: null, label: t('song.editor.noKey') },
    ...KEY_CODES.map((code) => ({ value: code, label: keyName(code) })),
]);

const tuningOptions = computed<ComboOption[]>(() =>
    TUNINGS.map((name) => ({ value: t(`song.tunings.${name}`), label: t(`song.tunings.${name}`) })),
);

const customTuning = (text: string): string => t('song.editor.tuningCustom', { value: text });

const focus = computed(() => {
    const field = dialogs.state.field;
    return `[data-field='${field === 'duration' ? 'durationSeconds' : field}']`;
});

const errorOf = (field: Field): string | null =>
    field === 'durationSeconds' ? (durationError.value ?? fields.of(field)) : fields.of(field);

async function save(): Promise<void> {
    const current = song.value;
    if (current === null || saving.value) {
        return;
    }
    fields.clear();
    durationError.value = null;
    const seconds = parseDuration(duration.value);
    if (seconds === 'invalid') {
        durationError.value = t('song.editor.durationInvalid');
        return;
    }
    saving.value = true;
    try {
        const updated = await api.change('edit-song', {
            id: current.id,
            title: title.value,
            bpm: bpm.value,
            key: key.value,
            tuning: tuning.value === null || tuning.value.trim() === '' ? null : tuning.value.trim(),
            durationSeconds: seconds,
            isrc: normaliseIsrc(isrc.value),
            notes: current.notes,
        });
        open.value = false;
        toast.success(t('song.editor.saved', { title: updated.title }));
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
    <BaseModal v-model:open="open" :title="t('song.editor.title')" :focus="focus">
        <form :id="formId" class="song-editor" novalidate @submit.prevent="save">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('song.editor.name')" :error="errorOf('title')">
                <TextInput
                    :id="id"
                    v-model="title"
                    data-field="title"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="SONG_TITLE_MAX"
                />
            </FormField>
            <div class="song-editor__pair">
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('song.facts.tempo')" :error="errorOf('bpm')">
                    <BaseNumberField
                        :id="id"
                        v-model="bpm"
                        field="bpm"
                        :min="BPM_MIN"
                        :max="BPM_MAX"
                        :fraction-digits="2"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :suffix="t('song.editor.bpmUnit')"
                        :decrement-label="t('song.editor.decrease')"
                        :increment-label="t('song.editor.increase')"
                    />
                </FormField>
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('song.facts.duration')" :error="errorOf('durationSeconds')">
                    <TextInput
                        :id="id"
                        v-model="duration"
                        data-field="durationSeconds"
                        inputmode="numeric"
                        :placeholder="t('song.editor.duration')"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="DURATION_INPUT_MAX"
                    />
                </FormField>
            </div>
            <div class="song-editor__pair">
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('song.facts.key')" :error="errorOf('key')">
                    <BaseCombobox
                        :id="id"
                        v-model="key"
                        field="key"
                        :options="keyOptions"
                        :label="t('song.facts.key')"
                        :placeholder="t('song.editor.keyPlaceholder')"
                        :invalid="invalid"
                        :described-by="describedBy"
                    />
                </FormField>
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('song.facts.tuning')" :error="errorOf('tuning')">
                    <BaseCombobox
                        :id="id"
                        v-model="tuning"
                        field="tuning"
                        :options="tuningOptions"
                        :label="t('song.facts.tuning')"
                        :placeholder="t('song.editor.tuningPlaceholder')"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="TUNING_MAX"
                        :custom="customTuning"
                    />
                </FormField>
            </div>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('song.facts.isrc')"
                :error="errorOf('isrc')"
                :hint="t('song.editor.isrcHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="isrc"
                    data-field="isrc"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="ISRC_LENGTH + 3"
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
.song-editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.song-editor__pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
}
</style>
