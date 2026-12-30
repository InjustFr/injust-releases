<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FileLinkView, LibraryView, ReleaseDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import EmptyState from '../ui/EmptyState.vue';
import FileRow from '../files/FileRow.vue';
import { linkUrl } from '../../../domain/files/mediaUrl';
import { artworkCheck } from '../../../domain/releases/artworkCheck';
import { releaseFiles } from '../../../domain/releases/files';
import { useApi } from '../../../application/useApi';
import { useFileActions } from '../../../application/useFileActions';
import { useImageSize } from '../../composables/useImageSize';
import { useLocate } from '../../../application/useLocate';
import { usePlayer } from '../../../application/usePlayer';
import { useReleasePage } from '../../../application/useReleasePage';
import { useRootMissing } from '../../../application/useRootMissing';

const props = defineProps<{ release: ReleaseDetailView }>();

const { t } = useI18n();
const page = useReleasePage();
const player = usePlayer();
const locate = useLocate();
const api = useApi();
const fileActions = useFileActions();
const library = ref<LibraryView | null>(null);
const { rootMissing, openLibrary } = useRootMissing(library);

void api.load('show-library', {}, library).catch(() => undefined);

const grouped = computed(() => releaseFiles(props.release.files, props.release.plan.steps));
const everything = computed(() => [...props.release.files, ...grouped.value.onSteps.map((entry) => entry.file)]);
const coverUrl = computed(() => (props.release.coverLinkId === null ? null : linkUrl(props.release.coverLinkId)));
const coverSize = useImageSize(coverUrl);
const coverCheck = computed(() => (coverSize.value === null ? null : artworkCheck(coverSize.value.width, coverSize.value.height)));

const isCover = (file: FileLinkView): boolean => file.id === props.release.coverLinkId;
const context = (file: FileLinkView, owner: string) => ({ owner, cover: isCover(file) });
const handlers = (file: FileLinkView) => ({
    locate: () => {
        locate.open(file, everything.value);
    },
});
const primary = (file: FileLinkView, owner: string) => openLibrary(file) ?? fileActions.primary(file, context(file, owner), handlers(file));

function coverDetail(file: FileLinkView): { text: string; warn: boolean } | null {
    if (!isCover(file)) {
        return null;
    }
    const check = coverCheck.value;
    const tag = t('release.artwork.tag');
    return check === null
        ? { text: tag, warn: false }
        : { text: `${tag}. ${t(check.key, { w: check.width, h: check.height })}`, warn: !check.ok };
}

function play(file: FileLinkView): void {
    if (file.missing) {
        locate.open(file, everything.value);
        return;
    }
    void player.toggle({ link: file, title: file.label ?? file.name });
}
</script>

<template>
    <div class="release-files">
        <EmptyState v-if="grouped.count === 0" class="release-files__empty" :text="t('files.releaseEmpty')">
            <BaseButton variant="primary" @click="page.linkToRelease()">{{ t('files.linkFiles') }}</BaseButton>
        </EmptyState>
        <template v-else>
            <section v-for="group in grouped.groups" :key="group.key" class="release-files__group" :aria-labelledby="`files-${group.key}`">
                <h3 :id="`files-${group.key}`" class="release-files__title">{{ t(`files.group.${group.key}`) }}</h3>
                <FileRow
                    v-for="file in group.files"
                    :key="file.id"
                    :file="file"
                    :playing="player.playing(file.id)"
                    :loading="player.loading(file.id)"
                    :detail="coverDetail(file)"
                    :root-missing="rootMissing(file)"
                    :primary="primary(file, release.title)"
                    :menu="fileActions.menu(file, context(file, release.title), handlers(file))"
                    @play="play(file)"
                />
            </section>
            <section v-if="grouped.onSteps.length > 0" class="release-files__group" aria-labelledby="files-on-steps">
                <h3 id="files-on-steps" class="release-files__title">{{ t('files.group.onSteps') }}</h3>
                <FileRow
                    v-for="entry in grouped.onSteps"
                    :key="entry.file.id"
                    :file="entry.file"
                    :playing="player.playing(entry.file.id)"
                    :loading="player.loading(entry.file.id)"
                    :detail="{ text: t('files.onStep', { step: page.stepTitle(entry.step) }), warn: false }"
                    :root-missing="rootMissing(entry.file)"
                    :primary="primary(entry.file, page.stepTitle(entry.step))"
                    :menu="fileActions.menu(entry.file, context(entry.file, page.stepTitle(entry.step)), handlers(entry.file))"
                    @play="play(entry.file)"
                />
            </section>
            <p class="release-files__drop">{{ t('files.releaseDrop', { title: release.title }) }}</p>
        </template>
    </div>
</template>

<style scoped>
.release-files {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    max-width: 60rem;
}

.release-files__group {
    display: flex;
    flex-direction: column;
}

.release-files__title {
    padding-bottom: var(--space-1);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.release-files__drop {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
