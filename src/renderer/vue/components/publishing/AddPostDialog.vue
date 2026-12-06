<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PostKind, PostView, SongSummaryView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import PostFields from './PostFields.vue';
import PostSeriesField from '../series/PostSeriesField.vue';
import { useApi } from '../../composables/useApi';
import { usePostActions } from '../../composables/usePostActions';
import { usePublishingDialogs } from '../../composables/usePublishingDialogs';
import { useToday } from '../../composables/useToday';

const { t } = useI18n();
const api = useApi();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const today = useToday();
const formId = useId();

const day = ref<DayString | null>(null);
const kind = ref<PostKind | null>(null);
const songId = ref<string | null>(null);
const seriesId = ref<string | null>(null);
const title = ref('');
const notes = ref('');
const saving = ref(false);
const error = ref<string | null>(null);
const songs = ref<SongSummaryView[]>([]);
const before = ref<PostView[]>([]);

const open = computed({
    get: () => dialogs.state.adding,
    set: (value: boolean) => {
        dialogs.state.adding = value;
    },
});

watch(open, (value) => {
    if (!value) {
        return;
    }
    error.value = null;
    day.value = today.value;
    kind.value = null;
    songId.value = null;
    seriesId.value = dialogs.state.addingSeriesId;
    title.value = '';
    notes.value = '';
    void api
        .get('list-songs', {})
        .then((view) => {
            songs.value = view.songs.filter((song) => song.state !== 'shelved');
        })
        .catch(() => undefined);
    void api
        .get('show-publishing', {})
        .then((view) => {
            before.value = [...view.missed, ...view.posts];
        })
        .catch(() => undefined);
});

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value);

async function submit(): Promise<void> {
    const chosen = day.value;
    if (chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.add(before.value, chosen, {
            songId: songId.value,
            kind: kind.value,
            title: blankToNull(title.value),
            notes: blankToNull(notes.value),
            seriesId: seriesId.value,
        });
        open.value = false;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('publishing.add.title')">
        <form :id="formId" class="add-post" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.day')">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
            <PostFields
                v-model:kind="kind"
                v-model:song-id="songId"
                v-model:title="title"
                v-model:notes="notes"
                :songs="songs"
                :phase="null"
                :footage="null"
                :error="error"
            />
            <PostSeriesField v-model="seriesId" :own="null" :fixed="false" />
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="day === null">{{
                t('publishing.submit.add')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.add-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}
</style>
