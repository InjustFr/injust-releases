<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import NotesInput from '../ui/NotesInput.vue';
import { useSongActions } from '../../../application/useSongActions';
import { SONG_NOTES_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ song: SongDetailView }>();

const SAVED_FOR = 2000;
const SAVE_AFTER = 800;

const { t } = useI18n();
const actions = useSongActions();
const id = useId();

const text = ref(props.song.notes ?? '');
const saved = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;
let later: ReturnType<typeof setTimeout> | undefined;
let last = props.song.notes;
let writes = 0;
let writing: Promise<boolean>;

const draft = (): string | null => (text.value.trim() === '' ? null : text.value);

function read(notes: string | null): void {
    text.value = notes ?? '';
    last = notes;
}

watch(
    () => props.song.id,
    () => {
        read(props.song.notes);
    },
);

watch(
    () => props.song.notes,
    (notes) => {
        if (writes === 0 && draft() === last && document.activeElement?.id !== id) {
            read(notes);
        }
    },
);

async function write(current: SongDetailView, notes: string | null): Promise<boolean> {
    writes += 1;
    const done = await actions.saveNotes(current, notes);
    writes -= 1;
    if (!done) {
        last = current.notes;
        return false;
    }
    saved.value = true;
    if (timer !== null) {
        clearTimeout(timer);
    }
    timer = setTimeout(() => {
        saved.value = false;
    }, SAVED_FOR);
    return true;
}

function save(): Promise<boolean> {
    clearTimeout(later);
    const notes = draft();
    if (notes !== last) {
        last = notes;
        writing = write(props.song, notes);
    } else if (writes === 0) {
        return Promise.resolve(true);
    }
    return writing;
}

function onInput(value: string): void {
    text.value = value;
    clearTimeout(later);
    later = setTimeout(() => void save(), SAVE_AFTER);
}

defineExpose({ save });

onBeforeUnmount(() => {
    void save();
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
        <NotesInput
            :id="id"
            :model-value="text"
            :maxlength="SONG_NOTES_MAX"
            :placeholder="t('song.notesPlaceholder')"
            :rows="4"
            @update:model-value="onInput"
            @blur="save"
        />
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
