<script setup lang="ts">
import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { LibraryView, SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import FileRow from '../files/FileRow.vue';
import { kindAllowed } from '../../../domain/files/kinds';
import { newestMix, songFiles, type SongFile } from '../../../domain/songs/files';
import { useFileActions, type FileHandlers } from '../../../application/useFileActions';
import { isFreshLink } from '../../../application/useLinkFiles';
import { usePlayer } from '../../../application/usePlayer';
import { useRootMissing } from '../../../application/useRootMissing';
import { useSongPage } from '../../../application/useSongPage';

const props = defineProps<{ song: SongDetailView; library: LibraryView | null }>();

const { t } = useI18n();
const page = useSongPage();
const player = usePlayer();
const fileActions = useFileActions();

const filter = computed(() => page.stageFilter.value);
const filterStage = computed(() => props.song.stages.find((stage) => stage.id === filter.value) ?? null);
const files = computed(() => songFiles(props.song, filterStage.value === null ? null : filterStage.value.id));
const hasMasters = computed(() => files.value.groups.some((group) => group.key === 'master'));
const empty = computed(() => filterStage.value === null && files.value.count === 0);
const hasMix = computed(() => newestMix(props.song) !== null);

const { rootMissing, openLibrary } = useRootMissing(toRef(props, 'library'));

const context = computed(() => ({ owner: props.song.title, cover: false }));

function handlers(entry: SongFile): FileHandlers {
    const { file } = entry;
    const extra: FileHandlers = {
        locate: () => {
            page.locate(file);
        },
        play: () => void page.play(file),
        'play-as-b': () => void page.playAsB(file),
    };
    if (hasMix.value) {
        extra.compare = () => void page.compare(file);
    }
    if (file.target.type === 'song' && !file.missing && kindAllowed(file.kind, 'stage')) {
        extra['attach-stage'] = () => {
            page.attaching.value = file;
        };
    }
    if (file.target.type === 'stage' && !file.missing) {
        extra['attach-song'] = () => void page.attach(file, null);
    }
    return extra;
}

function primary(entry: SongFile): { label: string; run: () => void } | null {
    const { file } = entry;
    const library = openLibrary(file);
    if (library !== null) {
        return library;
    }
    if (file.kind === 'master' && file.playable && !file.missing && hasMix.value) {
        return { label: t('files.compare'), run: () => void page.compare(file) };
    }
    return fileActions.primary(file, context.value, handlers(entry));
}
</script>

<template>
    <section class="song-files" aria-labelledby="song-files">
        <h2 id="song-files" class="song-files__title">{{ t('song.files') }}</h2>
        <p v-if="filterStage !== null" class="song-files__filter">
            <span>{{ t('song.filterNote', { stage: page.stageTitle(filterStage) }) }}</span>
            <BaseButton size="compact" variant="ghost" @click="page.stageFilter.value = null">{{ t('song.showAll') }}</BaseButton>
        </p>
        <p v-if="empty" class="song-files__empty">
            {{ t('song.filesEmpty') }}
            <BaseButton size="compact" @click="page.linkToSong()">{{ t('song.actions.linkFiles') }}</BaseButton>
        </p>
        <template v-else>
            <section v-if="filterStage === null && !hasMasters" class="song-files__group" aria-labelledby="song-files-master">
                <h3 id="song-files-master" class="song-files__heading">{{ t('files.group.master') }}</h3>
                <p class="song-files__note">{{ t('song.mastersEmpty') }}</p>
            </section>
            <section v-for="group in files.groups" :key="group.key" class="song-files__group" :aria-labelledby="`song-files-${group.key}`">
                <h3 :id="`song-files-${group.key}`" class="song-files__heading">{{ t(`files.group.${group.key}`) }}</h3>
                <FileRow
                    v-for="entry in group.files"
                    :key="entry.file.id"
                    :file="entry.file"
                    :playing="player.playing(entry.file.id)"
                    :loading="player.loading(entry.file.id)"
                    :is-new="isFreshLink(entry.file.id)"
                    :stage="entry.stage === null ? null : page.stageTitle(entry.stage)"
                    :deck="player.deckOf(entry.file.id)"
                    :root-missing="rootMissing(entry.file)"
                    :primary="primary(entry)"
                    :menu="fileActions.menu(entry.file, context, handlers(entry))"
                    @play="page.play(entry.file)"
                />
            </section>
            <p class="song-files__drop">{{ t('song.filesDrop', { title: song.title }) }}</p>
        </template>
    </section>
</template>

<style scoped>
.song-files {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
}

.song-files__title {
    font: 600 var(--text-section) / 1.3 var(--font-sleeve);
}

.song-files__filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.song-files__group {
    display: flex;
    flex-direction: column;
}

.song-files__heading {
    padding-bottom: var(--space-1);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.song-files__note,
.song-files__drop,
.song-files__empty {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.song-files__note,
.song-files__drop {
    color: var(--color-muted);
}

.song-files__empty {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
}
</style>
