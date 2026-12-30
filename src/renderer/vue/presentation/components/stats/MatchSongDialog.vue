<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, SongSummaryView, StatRowView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatActions } from '../../../application/useStatActions';
import { useStatText } from '../../../application/useStatText';

const props = defineProps<{ songs: readonly SongSummaryView[]; today: DayString }>();

const row = defineModel<StatRowView | null>('row', { required: true });

const { t } = useI18n();
const format = useDayFormat();
const text = useStatText();
const actions = useStatActions();
const formId = useId();

const songId = ref<string | null>(null);
const saving = ref(false);

const open = computed({
    get: () => row.value !== null,
    set: (value: boolean) => {
        if (!value) {
            row.value = null;
        }
    },
});

watch(row, (value) => {
    songId.value = value?.suggestions.songs[0]?.id ?? null;
});

const options = computed<ComboOption[]>(() => {
    const suggested = row.value?.suggestions.songs ?? [];
    const ids = new Set(suggested.map((song) => song.id));
    return [
        ...suggested.map((song) => ({ value: song.id, label: song.title, hint: t('stats.matchSong.suggested') })),
        ...props.songs
            .filter((song) => !ids.has(song.id) && song.state !== 'shelved')
            .map((song) => ({ value: song.id, label: song.title })),
    ];
});

const lede = computed(() => {
    const current = row.value;
    if (current === null) {
        return '';
    }
    const label = current.label ?? t('stats.noLabel');
    const source = text.sourceName(current.source);
    return current.day === null
        ? t('stats.matchSong.ledeNoDay', { label, source })
        : t('stats.matchSong.lede', { label, source, day: format.value.day(current.day, props.today) });
});

async function submit(): Promise<void> {
    const current = row.value;
    const id = songId.value;
    const label = [...(current?.suggestions.songs ?? []), ...props.songs].find((song) => song.id === id)?.title ?? '';
    if (current === null || id === null || saving.value) {
        return;
    }
    saving.value = true;
    const done = await actions.match(current, { type: 'song', songId: id }, label);
    saving.value = false;
    if (done) {
        row.value = null;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('stats.matchSong.title')">
        <form :id="formId" class="match-song" novalidate @submit.prevent="submit">
            <p class="match-song__lede">{{ lede }}</p>
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('stats.dialog.song')">
                <BaseCombobox
                    :id="id"
                    v-model="songId"
                    :options="options"
                    :label="t('stats.dialog.song')"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :empty="t('stats.matchSong.none')"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="songId === null">{{
                t('stats.matchSong.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.match-song {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.match-song__lede {
    overflow-wrap: anywhere;
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
