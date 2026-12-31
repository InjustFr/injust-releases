<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SeriesView, SongSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { rhythmChoices } from '../../../domain/series/list';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { useSeriesActions } from '../../../application/useSeriesActions';

const ROTATION = 'rotation';

const { t } = useI18n();
const actions = usePostActions();
const seriesActions = useSeriesActions();
const dialogs = usePublishingDialogs();
const format = useDayFormat();
const formId = useId();

const series = ref<SeriesView[] | null>(null);
const songs = ref<SongSummaryView[]>([]);
const rhythmId = ref<string | null>(null);
const seriesId = ref<string | null>(null);
const songId = ref<string | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const post = computed(() => dialogs.state.replacing);
const open = computed({
    get: () => post.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.replacing = null;
        }
    },
});

watch(post, async (current) => {
    error.value = null;
    series.value = null;
    seriesId.value = null;
    if (current === null) {
        return;
    }
    try {
        const [view, list] = await Promise.all([seriesActions.list(), actions.songList()]);
        if (dialogs.state.replacing !== current) {
            return;
        }
        songs.value = list.songs.filter((song) => song.state !== 'shelved');
        rhythmId.value = view.rhythmSeries?.id ?? null;
        series.value = rhythmChoices(view.series).filter((entry) => entry.id !== current.series?.id);
        seriesId.value = (series.value.find((entry) => entry.id === rhythmId.value) ?? series.value[0])?.id ?? null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    }
});

watch(seriesId, (chosen) => {
    songId.value = chosen === rhythmId.value ? ROTATION : null;
});

const title = computed(() =>
    post.value === null
        ? ''
        : t('publishing.replace.title', { kind: actions.kindName(post.value), day: format.value.dayYear(post.value.day) }),
);

const seriesOptions = computed<SelectOption<string | null>[]>(() =>
    (series.value ?? []).map((entry) => ({ value: entry.id, label: entry.name })),
);

const songOptions = computed<ComboOption[]>(() => [
    { value: ROTATION, label: t('publishing.replace.rotation') },
    ...(series.value !== null && seriesId.value === rhythmId.value ? [] : [{ value: null, label: t('publishing.field.noSong') }]),
    ...songs.value.map((song) => ({ value: song.id, label: song.title })),
]);

async function submit(): Promise<void> {
    const current = post.value;
    const chosen = series.value?.find((entry) => entry.id === seriesId.value);
    if (current === null || chosen === undefined || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.replaceSeries(current, chosen, songId.value === ROTATION ? {} : { songId: songId.value });
        dialogs.state.replacing = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title" focus=".select">
        <form :id="formId" class="replace-series" novalidate @submit.prevent="submit">
            <p v-if="series !== null && series.length === 0" class="replace-series__none">{{ t('publishing.replace.none') }}</p>
            <template v-else>
                <FormField v-slot="{ id, describedBy }" :label="t('series.field.label')" :hint="t('publishing.replace.help')">
                    <BaseSelect
                        :id="id"
                        v-model="seriesId"
                        :options="seriesOptions"
                        :label="t('series.field.label')"
                        :aria-describedby="describedBy"
                    />
                </FormField>
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.song')" :error="error">
                    <BaseCombobox
                        :id="id"
                        v-model="songId"
                        :options="songOptions"
                        :label="t('publishing.field.song')"
                        :invalid="invalid"
                        :described-by="describedBy"
                    />
                </FormField>
            </template>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="seriesId === null">{{
                t('publishing.submit.replace')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.replace-series {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.replace-series__none {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
