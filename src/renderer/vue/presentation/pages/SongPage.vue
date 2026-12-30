<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { LibraryView, SongDetailView } from '../../../../contract/views';
import BaseButton from '../components/ui/BaseButton.vue';
import InkedTitle from '../components/ui/InkedTitle.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import RowMenu from '../components/ui/RowMenu.vue';
import AttachLinkDialog from '../components/song/AttachLinkDialog.vue';
import SongFacts from '../components/song/SongFacts.vue';
import SongFiles from '../components/song/SongFiles.vue';
import SongNotes from '../components/song/SongNotes.vue';
import SongResults from '../components/stats/SongResults.vue';
import StageList from '../components/song/StageList.vue';
import SongLyrics from '../components/sheet/SongLyrics.vue';
import type { ApiError } from '../../domain/errors/ApiError';
import { inkOf } from '../../domain/songs/ink';
import { SEPARATOR, type MenuEntry } from '../../domain/ui/menu';
import { useApi } from '../../application/useApi';
import { useDropTarget } from '../composables/useDropTarget';
import { onMenuCommand } from '../../application/useEvents';
import { usePostActions } from '../../application/usePostActions';
import { usePublishingDialogs } from '../../application/usePublishingDialogs';
import { useSongActions } from '../../application/useSongActions';
import { useSongDialogs } from '../../application/useSongDialogs';
import { useSheetDialogs } from '../../application/useSheetDialogs';
import { provideSongPage } from '../../application/useSongPage';
import { useToast } from '../../application/useToast';

const { t } = useI18n();
const api = useApi();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const actions = useSongActions();
const dialogs = useSongDialogs();
const postActions = usePostActions();
const publishingDialogs = usePublishingDialogs();
const sheetDialogs = useSheetDialogs();

const song = ref<SongDetailView | null>(null);
const library = ref<LibraryView | null>(null);
const id = computed(() => (typeof route.params['id'] === 'string' ? route.params['id'] : ''));
const page = provideSongPage(song);

function failed(error: ApiError): void {
    toast.error(error.message);
    if (error.isNotFound()) {
        void router.replace('/songs');
    }
}

watch(
    id,
    (value) => {
        song.value = null;
        page.stageFilter.value = null;
        page.editing.value = false;
        page.renaming.value = null;
        page.stageErrors.clear();
        if (value !== '') {
            void api.load('show-song', { id: value }, song, failed).catch(() => undefined);
        }
    },
    { immediate: true },
);
void api.load('show-library', {}, library).catch(() => undefined);

const ANCHORS: Readonly<Record<string, string>> = { '#lyrics': 'lyrics', '#files': 'song-files' };

watch(
    () => [song.value?.id, route.hash] as const,
    ([loaded, hash]) => {
        const anchor = ANCHORS[hash];
        if (loaded === undefined || anchor === undefined) {
            return;
        }
        void nextTick(() => {
            const target = document.getElementById(anchor);
            target?.scrollIntoView({ block: 'start' });
            target?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true });
        });
    },
);

const ink = computed(() => (song.value === null ? { ink: 0, final: false } : inkOf(song.value)));

async function stopPromoting(current: SongDetailView): Promise<void> {
    try {
        await postActions.stop(current.promotion, current.today, current.today);
    } catch (error) {
        postActions.fail(error);
    }
}

async function promoteNow(current: SongDetailView): Promise<void> {
    try {
        await postActions.promote(current.id, current.title, current.today);
    } catch (error) {
        postActions.fail(error);
    }
}

const menu = computed<MenuEntry[]>(() => {
    const current = song.value;
    if (current === null) {
        return [];
    }
    const entries: MenuEntry[] = [
        {
            id: 'edit-song',
            label: t('song.actions.edit'),
            run: () => {
                dialogs.edit(current);
            },
        },
        {
            id: 'add-to-release',
            label: t('song.addToRelease'),
            run: () => {
                dialogs.addToRelease(current);
            },
        },
        {
            id: 'edit-release-info',
            label: t('sheet.info.menu'),
            run: () => {
                sheetDialogs.releaseInfo(current.id);
            },
        },
        {
            id: 'edit-credits',
            label: t('songCredits.menu'),
            run: () => {
                sheetDialogs.credits(current.id);
            },
        },
        {
            id: 'mark-declared',
            label: current.sacemDeclaredOn === null ? t('sheet.declare.menu') : t('sheet.declare.change'),
            run: () => {
                sheetDialogs.declare(current, current.sacemDeclaredOn);
            },
        },
        { id: 'link-logic-project', label: t('song.actions.linkLogic'), run: () => void page.linkToSong(undefined, 'logic-project') },
        { id: 'link-folder', label: t('song.actions.linkFolder'), run: () => void page.linkToSong(undefined, 'folder') },
    ];
    const promotion = current.promotion;
    if (promotion.state === 'active') {
        entries.push({ id: 'stop-promoting', label: t('publishing.stop'), run: () => void stopPromoting(current) });
    } else if (current.state !== 'shelved') {
        entries.push(
            promotion.state === 'none' && promotion.outSince === null
                ? {
                      id: 'promote',
                      label: t('song.promotion.promote'),
                      run: () => {
                          publishingDialogs.promote(current.id);
                      },
                  }
                : {
                      id: promotion.state === 'stopped' ? 'promote-again' : 'promote-now',
                      label: promotion.state === 'stopped' ? t('publishing.promoteAgain') : t('publishing.promoteNow'),
                      run: () => void promoteNow(current),
                  },
        );
    }
    if (current.state !== 'finished' && current.stages.length > 0) {
        entries.push({ id: 'complete-stages', label: t('song.actions.complete'), run: () => void actions.complete(current) });
    }
    entries.push(
        current.state === 'shelved'
            ? { id: 'unshelve-song', label: t('songs.menu.unshelve'), run: () => void actions.unshelve(current) }
            : { id: 'shelve-song', label: t('song.shelve'), run: () => void actions.shelve(current) },
        SEPARATOR,
        { id: 'delete-song', label: t('song.actions.delete'), danger: true, run: () => void actions.remove(current, true) },
    );
    return entries;
});

const drop = useDropTarget((paths) => page.linkToSong(paths));

function onKeydown(event: KeyboardEvent): void {
    if (song.value === null) {
        return;
    }
    if (event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        void page.linkToSong();
    }
}

const stopLinkCommand = onMenuCommand('link-files', () => {
    void page.linkToSong();
});

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    stopLinkCommand();
});
</script>

<template>
    <div :class="['song-page', { 'song-page--drop': drop.active.value }]" v-on="drop.on">
        <PageHeader :title="song?.title ?? ''" :ink="song === null ? null : ink">
            <template v-if="song !== null" #title>
                <InkedTitle class="song-page__ink" size="display" :ink="ink.ink" :final="ink.final">{{ song.title }}</InkedTitle>
            </template>
            <template v-if="song !== null" #actions>
                <BaseButton size="compact" @click="page.linkToSong()">{{ t('song.actions.linkFiles') }}</BaseButton>
                <RowMenu :items="menu" />
            </template>
        </PageHeader>
        <template v-if="song !== null">
            <SongFacts :song="song" class="song-page__facts" />
            <div class="song-page__columns">
                <div class="song-page__main">
                    <StageList :song="song" />
                    <SongLyrics :song="song" />
                    <SongNotes :song="song" />
                    <SongResults v-if="song.results !== null" :results="song.results" :today="song.today" />
                </div>
                <SongFiles :song="song" :library="library" />
            </div>
            <AttachLinkDialog />
        </template>
        <p v-if="drop.active.value && song !== null" class="song-page__caption" aria-live="polite">
            <span>{{ t('files.drop.song', { n: drop.count.value, target: song.title }, drop.count.value) }}</span>
            <span class="song-page__safe">{{ t('files.drop.safe') }}</span>
        </p>
    </div>
</template>

<style scoped>
.song-page {
    position: relative;
    min-height: 100%;
}

.song-page__ink {
    transition:
        font-weight var(--duration-weight) var(--ease-ink),
        color var(--duration-weight) var(--ease-ink);
}

.song-page__facts {
    margin-top: var(--space-3);
}

.song-page__columns {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    margin-top: var(--space-6);
}

.song-page__main {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
}

@container main (min-width: 60rem) {
    .song-page__columns {
        display: grid;
        grid-template-columns: 26rem minmax(0, 1fr);
        align-items: start;
        gap: calc(var(--space-6) * 1.5);
    }
}

.song-page--drop::after {
    position: absolute;
    inset: 0 calc(-1 * var(--space-3));
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}

.song-page__caption {
    position: fixed;
    bottom: var(--space-5);
    left: 50%;
    z-index: var(--z-banner);
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    box-shadow: var(--shadow-overlay);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    transform: translateX(-50%);
    pointer-events: none;
}

.song-page__safe {
    color: var(--color-muted);
    font-weight: 400;
}
</style>
