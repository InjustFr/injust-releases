<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PromotedSongView, SongSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { useToday } from '../../../application/useToday';

const { t } = useI18n();
const api = useApi();
const format = useDayFormat();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const today = useToday();
const formId = useId();

const songId = ref<string | null>(null);
const day = ref<DayString | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);
const songs = ref<SongSummaryView[]>([]);
const promoted = ref<PromotedSongView[]>([]);

const open = computed({
    get: () => dialogs.state.promoting,
    set: (value: boolean) => {
        dialogs.state.promoting = value;
    },
});

watch(open, (value) => {
    if (!value) {
        return;
    }
    error.value = null;
    songId.value = null;
    day.value = today.value;
    const preset = dialogs.state.promoteSongId;
    void api
        .get('list-songs', {})
        .then((view) => {
            songs.value = view.songs;
            songId.value = preset;
        })
        .catch(() => undefined);
    void api
        .get('show-publishing', {})
        .then((view) => {
            promoted.value = [...view.songs, ...view.stopped];
        })
        .catch(() => undefined);
});

const stateOf = (id: string): PromotedSongView | null => promoted.value.find((entry) => entry.song.id === id) ?? null;

function hintOf(song: SongSummaryView): string | undefined {
    const promotion = stateOf(song.id);
    if (promotion?.state === 'stopped' && promotion.stoppedOn !== null) {
        return t('publishing.promoteDialog.stateStopped', { day: format.value.day(promotion.stoppedOn, today.value) });
    }
    const out = song.releases
        .filter((release) => release.out && release.releaseOn !== null)
        .map((release) => release.releaseOn ?? '')
        .sort()[0];
    if (out !== undefined) {
        return t('publishing.promoteDialog.stateOut', { month: format.value.monthYear(out) });
    }
    return song.state === 'idea' ? t('publishing.promoteDialog.stateIdea') : undefined;
}

const options = computed<ComboOption[]>(() =>
    songs.value
        .filter((song) => song.state !== 'shelved' && stateOf(song.id)?.state !== 'active')
        .map((song) => {
            const hint = hintOf(song);
            return hint === undefined ? { value: song.id, label: song.title } : { value: song.id, label: song.title, hint };
        }),
);

async function submit(): Promise<void> {
    const id = songId.value;
    const chosen = day.value;
    const song = songs.value.find((candidate) => candidate.id === id);
    if (song === undefined || chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.promote(song.id, song.title, chosen);
        open.value = false;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('publishing.promoteDialog.title')">
        <form :id="formId" class="promote" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.song')" :error="error">
                <BaseCombobox
                    :id="id"
                    v-model="songId"
                    :options="options"
                    :label="t('publishing.field.song')"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :empty="t('publishing.promoteDialog.none')"
                />
            </FormField>
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.from')">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="songId === null || day === null">{{
                t('publishing.promoteDialog.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.promote {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
