<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Platform, PostKind, SongSummaryView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import PostChecklist from './PostChecklist.vue';
import PostFields from './PostFields.vue';
import PostSeriesField from '../series/PostSeriesField.vue';
import { postFootage } from '../../publishing/rows';
import { useApi } from '../../composables/useApi';
import { useDayFormat } from '../../composables/useDayFormat';
import { usePostActions } from '../../composables/usePostActions';
import { usePublishingDialogs } from '../../composables/usePublishingDialogs';

const { t } = useI18n();
const api = useApi();
const format = useDayFormat();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const formId = useId();

const kind = ref<PostKind | null>(null);
const songId = ref<string | null>(null);
const seriesId = ref<string | null>(null);
const title = ref('');
const notes = ref('');
const saving = ref(false);
const error = ref<string | null>(null);
const songs = ref<SongSummaryView[]>([]);
const platforms = ref<Platform[]>([]);

const post = computed(() => dialogs.state.editing);
const open = computed({
    get: () => post.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.editing = null;
        }
    },
});

watch(post, (current) => {
    error.value = null;
    if (current === null) {
        return;
    }
    kind.value = current.kind;
    songId.value = null;
    seriesId.value = current.series?.id ?? null;
    title.value = current.title ?? '';
    notes.value = current.notes ?? '';
    void api
        .get('list-songs', {})
        .then((view) => {
            songs.value = view.songs;
            songId.value = current.song?.id ?? null;
        })
        .catch(() => undefined);
    void api
        .get('show-publishing', {})
        .then((view) => {
            platforms.value = view.settings.platforms;
        })
        .catch(() => undefined);
});

const origin = computed(() => {
    const current = post.value;
    if (current === null) {
        return '';
    }
    const day = format.value.dayYear(current.day);
    if (current.outOfPlan) {
        return t('publishing.edit.origin.outOfPlan', { day });
    }
    if (current.origin === 'added') {
        return t('publishing.edit.origin.added', { day });
    }
    if (current.moved && current.plannedDay !== null) {
        return t('publishing.edit.origin.moved', { day, from: format.value.dayYear(current.plannedDay) });
    }
    if (current.origin === 'week' && current.release !== null) {
        return t('publishing.edit.origin.week', { day, release: current.release.title });
    }
    return t('publishing.edit.origin.plan', { day });
});

const footage = computed(() => {
    const current = post.value;
    if (current?.kind !== kind.value) {
        return null;
    }
    const line = postFootage(current);
    return line === null ? null : t(line.key, { day: format.value.dayYear(line.day) });
});

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value);

async function save(): Promise<void> {
    const current = post.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.save(current, {
            songId: songId.value,
            kind: kind.value,
            title: blankToNull(title.value),
            notes: blankToNull(notes.value),
            ...(current.seriesFixed ? {} : { seriesId: seriesId.value }),
        });
        dialogs.state.editing = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}

function move(): void {
    const current = post.value;
    if (current === null) {
        return;
    }
    dialogs.state.editing = null;
    dialogs.move(current);
}

async function reset(): Promise<void> {
    const current = post.value;
    if (current === null) {
        return;
    }
    dialogs.state.editing = null;
    await actions.reset(current);
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('publishing.edit.title')" focus=".select">
        <form v-if="post !== null" :id="formId" class="edit-post" novalidate @submit.prevent="save">
            <div class="edit-post__origin">
                <p class="edit-post__origin-text">{{ origin }}</p>
                <BaseButton size="compact" @click="move">{{ t('publishing.edit.move') }}</BaseButton>
            </div>
            <PostFields
                v-model:kind="kind"
                v-model:song-id="songId"
                v-model:title="title"
                v-model:notes="notes"
                :songs="songs"
                :phase="dialogs.state.phase"
                :footage="footage"
                :error="error"
            />
            <PostSeriesField v-model="seriesId" :own="post.series" :fixed="post.seriesFixed" />
            <PostChecklist v-if="platforms.length > 0" :platforms="platforms" compact />
        </form>
        <template v-if="post !== null && post.resettable" #aside>
            <BaseButton variant="ghost" @click="reset">{{ t('publishing.menu.reset') }}</BaseButton>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('publishing.submit.save') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.edit-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.edit-post__origin {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-3);
}

.edit-post__origin-text {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
