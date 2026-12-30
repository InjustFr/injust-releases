<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import NotesInput from '../ui/NotesInput.vue';
import { useApi } from '../../../application/useApi';
import { useToast } from '../../../application/useToast';
import { LYRICS_MAX } from '../../../domain/forms/limits';
import { useSheetWords } from '../../../application/useSheetWords';
import { checkText } from '../../../domain/sheet/fields';
import { lyricsChecks } from '../../../domain/sheet/lyricsLint';

const props = defineProps<{ song: SongDetailView }>();

const SAVED_FOR = 2000;

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const id = useId();
const words = useSheetWords();

const text = ref(props.song.lyrics ?? '');
const saved = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

watch(
    () => props.song.id,
    () => {
        text.value = props.song.lyrics ?? '';
    },
);

watch(
    () => props.song.lyrics,
    (lyrics) => {
        if (document.activeElement?.id !== id) {
            text.value = lyrics ?? '';
        }
    },
);

const instrumental = computed(() => props.song.metadata.instrumental);
const notes = computed(() => lyricsChecks(props.song.lyrics).map((check) => ({ key: check.key, text: checkText(check, words.value) })));

async function save(): Promise<void> {
    const current = props.song;
    const lyrics = text.value.trim() === '' ? null : text.value;
    if (lyrics === current.lyrics || instrumental.value) {
        return;
    }
    try {
        await api.change('edit-song-lyrics', { songId: current.id, lyrics });
        saved.value = true;
        if (timer !== null) {
            clearTimeout(timer);
        }
        timer = setTimeout(() => {
            saved.value = false;
        }, SAVED_FOR);
    } catch (failure) {
        toast.failure(failure, t('common.unexpected'));
    }
}

onBeforeUnmount(() => {
    if (timer !== null) {
        clearTimeout(timer);
    }
});
</script>

<template>
    <section id="lyrics" class="song-lyrics" aria-labelledby="song-lyrics">
        <header class="song-lyrics__header">
            <h2 id="song-lyrics" class="song-lyrics__title">
                <label :for="id">{{ t('sheet.lyrics.title') }}</label>
            </h2>
            <span v-if="saved" class="song-lyrics__saved" role="status">{{ t('sheet.lyrics.saved') }}</span>
        </header>
        <p v-if="instrumental" class="song-lyrics__instrumental">{{ t('sheet.lyrics.instrumental') }}</p>
        <template v-else>
            <NotesInput
                :id="id"
                v-model="text"
                :maxlength="LYRICS_MAX"
                :placeholder="t('sheet.lyrics.placeholder')"
                :rows="8"
                @blur="save"
            />
            <ul v-if="notes.length > 0" class="song-lyrics__checks">
                <li v-for="note in notes" :key="note.key">{{ note.text }}</li>
            </ul>
        </template>
    </section>
</template>

<style scoped>
.song-lyrics {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.song-lyrics__header {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
}

.song-lyrics__title {
    font: 600 var(--text-section) / 1.3 var(--font-sleeve);
}

.song-lyrics__saved {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.song-lyrics__instrumental {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.song-lyrics__checks {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
