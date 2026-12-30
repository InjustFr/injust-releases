<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import NotesInput from '../ui/NotesInput.vue';
import { useApi } from '../../../application/useApi';
import { useToast } from '../../../application/useToast';
import { SONG_NOTES_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ song: SongDetailView }>();

const SAVED_FOR = 2000;

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const id = useId();

const text = ref(props.song.notes ?? '');
const saved = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

watch(
    () => props.song.id,
    () => {
        text.value = props.song.notes ?? '';
    },
);

watch(
    () => props.song.notes,
    (notes) => {
        if (document.activeElement?.id !== id) {
            text.value = notes ?? '';
        }
    },
);

async function save(): Promise<void> {
    const current = props.song;
    const notes = text.value.trim() === '' ? null : text.value;
    if (notes === current.notes) {
        return;
    }
    try {
        await api.change('edit-song', {
            id: current.id,
            title: current.title,
            bpm: current.bpm,
            key: current.key,
            tuning: current.tuning,
            durationSeconds: current.durationSeconds,
            isrc: current.isrc,
            notes,
        });
        saved.value = true;
        if (timer !== null) {
            clearTimeout(timer);
        }
        timer = setTimeout(() => {
            saved.value = false;
        }, SAVED_FOR);
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

onBeforeUnmount(() => {
    if (timer !== null) {
        clearTimeout(timer);
    }
});
</script>

<template>
    <section class="song-notes" aria-labelledby="song-notes">
        <header class="song-notes__header">
            <h2 id="song-notes" class="song-notes__title">
                <label :for="id">{{ t('song.notes') }}</label>
            </h2>
            <span v-if="saved" class="song-notes__saved" role="status">{{ t('common.saved') }}</span>
        </header>
        <NotesInput :id="id" v-model="text" :maxlength="SONG_NOTES_MAX" :placeholder="t('song.notesPlaceholder')" :rows="4" @blur="save" />
    </section>
</template>

<style scoped>
.song-notes {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.song-notes__header {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
}

.song-notes__title {
    font: 600 var(--text-section) / 1.3 var(--font-sleeve);
}

.song-notes__saved {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
