<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';
import FieldError from '../ui/FieldError.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useToast } from '../../../application/useToast';
import { CODE_INPUT_MAX, DURATION_INPUT_MAX, PUBLISHER_MAX, VERSION_LABEL_MAX } from '../../../domain/forms/limits';
import { formatDuration } from '../../../domain/releases/durations';
import { metadataRequest, previewLimit } from '../../../domain/sheet/releaseInfo';
import { languageOptions } from '../../../domain/songs/languages';
import { maskDuration, parseDuration } from '../../../domain/songs/traits';

type Field = 'versionLabel' | 'language' | 'explicit' | 'instrumental' | 'previewStartSeconds' | 'iswc' | 'publisher' | 'followPhono';
type Explicit = 'yes' | 'no' | 'undecided';

const FIELD_OF: Readonly<Record<string, Field>> = {
    'song.unknown_language': 'language',
    'song.preview_out_of_range': 'previewStartSeconds',
    'song.invalid_iswc': 'iswc',
    'song.duplicate_iswc': 'iswc',
    'song.instrumental_has_lyrics': 'instrumental',
};

const FOCUS: Readonly<Record<string, string>> = {
    version: 'versionLabel',
    language: 'language',
    explicit: 'explicit',
    instrumental: 'instrumental',
    preview: 'previewStartSeconds',
    iswc: 'iswc',
    publisher: 'publisher',
    followPhono: 'followPhono',
};

const { t, locale } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useSheetDialogs();
const formId = useId();
const instrumentalId = useId();
const phonoId = useId();

const song = ref<SongDetailView | null>(null);
const version = ref('');
const language = ref<string | null>(null);
const explicit = ref<Explicit>('undecided');
const instrumental = ref(false);
const preview = ref('');
const iswc = ref('');
const publisher = ref('');
const followPhono = ref(false);
const previewError = ref<string | null>(null);
const saving = ref(false);
const fields = useFieldErrors<Field>((error) => FIELD_OF[error.type] ?? null);

const target = computed(() => dialogs.state.info);
const open = computed({
    get: () => target.value !== null && song.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.info = null;
        }
    },
});

function fill(current: SongDetailView): void {
    const m = current.metadata;
    version.value = m.versionLabel ?? '';
    language.value = m.language;
    explicit.value = m.explicit === null ? 'undecided' : m.explicit ? 'yes' : 'no';
    instrumental.value = m.instrumental;
    preview.value = m.previewStartSeconds === null ? '' : formatDuration(m.previewStartSeconds);
    iswc.value = m.iswc ?? '';
    publisher.value = m.publisher ?? '';
    followPhono.value = m.followPhono;
}

watch(
    target,
    (current) => {
        fields.clear();
        previewError.value = null;
        song.value = null;
        if (current === null) {
            return;
        }
        api.get('show-song', { id: current.songId })
            .then((loaded) => {
                if (dialogs.state.info === current) {
                    fill(loaded);
                    song.value = loaded;
                }
            })
            .catch((error: unknown) => {
                dialogs.state.info = null;
                toast.failure(error, t('common.unexpected'));
            });
    },
    { immediate: true },
);

watch(preview, (value) => {
    const masked = maskDuration(value);
    if (masked !== value && /^\d*:?\d*$/.test(value)) {
        preview.value = masked;
    }
});

const options = computed(() => languageOptions(locale.value));
const limit = computed(() => previewLimit(song.value?.durationSeconds ?? null));
const previewHint = computed(() => {
    const current = limit.value;
    if (current.kind === 'none') {
        return t('sheet.info.previewShort');
    }
    return current.kind === 'any' ? t('sheet.info.previewHelpAny') : t('sheet.info.previewHelp', { max: formatDuration(current.max) });
});
const focus = computed(() => `[data-field='${FOCUS[target.value?.field ?? ''] ?? 'versionLabel'}']`);

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

async function save(): Promise<void> {
    const current = song.value;
    if (current === null || saving.value) {
        return;
    }
    fields.clear();
    previewError.value = null;
    const start = parseDuration(preview.value);
    if (start === 'invalid') {
        previewError.value = t('sheet.info.previewInvalid');
        return;
    }
    saving.value = true;
    const before = metadataRequest(current);
    try {
        await api.change('edit-song-metadata', {
            songId: current.id,
            versionLabel: blankToNull(version.value.replace(/^\s*[([]\s*|\s*[)\]]\s*$/g, '')),
            language: language.value,
            explicit: explicit.value === 'undecided' ? null : explicit.value === 'yes',
            instrumental: instrumental.value,
            previewStartSeconds: start,
            iswc: blankToNull(iswc.value),
            publisher: blankToNull(publisher.value),
            followPhono: followPhono.value,
        });
        dialogs.state.info = null;
        toast.success(t('sheet.toast.info', { song: current.title }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('edit-song-metadata', before)
                    .then(() => undefined)
                    .catch((error: unknown) => {
                        toast.failure(error, t('common.unexpected'));
                    }),
        });
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}

function chooseExplicit(value: unknown): void {
    if (value === 'yes' || value === 'no' || value === 'undecided') {
        explicit.value = value;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="sheet" :title="t('sheet.info.title', { song: song?.title ?? '' })" :focus="focus">
        <form :id="formId" class="release-info" novalidate @submit.prevent="save">
            <div class="release-info__grid">
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('sheet.info.version')"
                    :error="fields.of('versionLabel')"
                    :hint="t('sheet.info.versionHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="version"
                        data-field="versionLabel"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="VERSION_LABEL_MAX"
                    />
                </FormField>
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('sheet.info.language')" :error="fields.of('language')">
                    <BaseCombobox
                        :id="id"
                        v-model="language"
                        :options="options"
                        :label="t('sheet.info.language')"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :empty="t('sheet.info.languageEmpty')"
                        field="language"
                    />
                </FormField>
                <FormField v-slot="{ describedBy }" group :label="t('sheet.info.explicit')" :error="fields.of('explicit')">
                    <ToggleGroupRoot
                        :model-value="explicit"
                        type="single"
                        class="release-info__toggle"
                        :aria-label="t('sheet.info.explicit')"
                        :aria-describedby="describedBy"
                        @update:model-value="chooseExplicit"
                    >
                        <ToggleGroupItem value="yes" class="release-info__segment" data-field="explicit">{{
                            t('sheet.info.explicitYes')
                        }}</ToggleGroupItem>
                        <ToggleGroupItem value="no" class="release-info__segment">{{ t('sheet.info.explicitNo') }}</ToggleGroupItem>
                        <ToggleGroupItem value="undecided" class="release-info__segment">{{
                            t('sheet.info.explicitUndecided')
                        }}</ToggleGroupItem>
                    </ToggleGroupRoot>
                </FormField>
                <div class="release-info__switch-field">
                    <label class="release-info__switch" :for="instrumentalId">
                        <BaseSwitch :id="instrumentalId" v-model="instrumental" data-field="instrumental" />
                        <span>{{ t('sheet.info.instrumental') }}</span>
                    </label>
                    <FieldError v-if="fields.of('instrumental') !== null">{{ fields.of('instrumental') }}</FieldError>
                </div>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('sheet.info.preview')"
                    :error="previewError ?? fields.of('previewStartSeconds')"
                    :hint="previewHint"
                >
                    <TextInput
                        :id="id"
                        v-model="preview"
                        class="release-info__short"
                        data-field="previewStartSeconds"
                        inputmode="numeric"
                        placeholder="1:05"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="DURATION_INPUT_MAX"
                    />
                </FormField>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('sheet.info.iswc')"
                    :error="fields.of('iswc')"
                    :hint="t('sheet.info.iswcHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="iswc"
                        data-field="iswc"
                        placeholder="T-123.456.789-0"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="CODE_INPUT_MAX"
                    />
                </FormField>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('sheet.info.publisher')"
                    :error="fields.of('publisher')"
                    :hint="t('sheet.info.publisherHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="publisher"
                        data-field="publisher"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="PUBLISHER_MAX"
                    />
                </FormField>
                <label class="release-info__switch" :for="phonoId">
                    <BaseSwitch :id="phonoId" v-model="followPhono" data-field="followPhono" />
                    <span>{{ t('sheet.info.followPhono') }}</span>
                </label>
            </div>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('sheet.info.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.release-info {
    --release-info-label: 9rem;

    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    container: release-info / inline-size;
}

@container release-info (min-width: 34rem) {
    .release-info__grid {
        gap: var(--space-4);
    }

    .release-info__grid > :deep(.form-field) {
        display: grid;
        grid-template-columns: var(--release-info-label) minmax(0, 1fr);
        align-items: baseline;
        column-gap: var(--space-4);
    }

    .release-info__grid > .release-info__switch-field,
    .release-info__grid > .release-info__switch {
        margin-left: calc(var(--release-info-label) + var(--space-4));
    }
}

.release-info__grid {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.release-info__toggle {
    display: inline-flex;
    align-self: flex-start;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
}

.release-info__segment {
    height: calc(var(--control-height) - 0.375rem);
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc(var(--radius-control) - 0.125rem);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1 var(--font-sleeve);
}

.release-info__segment[data-state='on'] {
    background: var(--color-selected);
    font-weight: 600;
}

.release-info__segment:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.release-info__switch-field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.release-info__switch {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    cursor: pointer;
}

.release-info__short {
    max-width: 8rem;
}
</style>
