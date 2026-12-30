<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView } from '../../../../../contract/views';
import NotesInput from '../ui/NotesInput.vue';
import { useApi } from '../../../application/useApi';
import { useToast } from '../../../application/useToast';
import { RELEASE_NOTES_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ release: ReleaseDetailView }>();

const SAVED_FOR = 2000;

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const id = useId();

const text = ref(props.release.notes ?? '');
const saved = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

watch(
    () => props.release.id,
    () => {
        text.value = props.release.notes ?? '';
    },
);

watch(
    () => props.release.notes,
    (notes) => {
        if (document.activeElement?.id !== id) {
            text.value = notes ?? '';
        }
    },
);

async function save(): Promise<void> {
    const current = props.release;
    const notes = text.value.trim() === '' ? null : text.value;
    if (notes === current.notes) {
        return;
    }
    try {
        await api.change('edit-release', { id: current.id, title: current.title, upc: current.upc, notes, tone: current.tone });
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
    <section class="release-notes" aria-labelledby="release-notes">
        <header class="release-notes__header">
            <h2 id="release-notes" class="release-notes__title">
                <label :for="id">{{ t('release.notes') }}</label>
            </h2>
            <span v-if="saved" class="release-notes__saved" role="status">{{ t('common.saved') }}</span>
        </header>
        <NotesInput
            :id="id"
            v-model="text"
            :maxlength="RELEASE_NOTES_MAX"
            :placeholder="t('release.notesPlaceholder')"
            :rows="5"
            @blur="save"
        />
    </section>
</template>

<style scoped>
.release-notes {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 48rem;
}

.release-notes__header {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
}

.release-notes__title {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.release-notes__saved {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
