<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ConfigProvider, TooltipProvider } from 'reka-ui';
import { RouterView, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleasesView, SongsView } from '../../../contract/views';
import AppSidebar from '../components/shell/AppSidebar.vue';
import AppTitlebar from '../components/shell/AppTitlebar.vue';
import EditLinkDialog from '../components/files/EditLinkDialog.vue';
import ImportWizard from '../components/library/ImportWizard.vue';
import LibraryBanner from '../components/library/LibraryBanner.vue';
import LinkSuggestionsDialog from '../components/library/LinkSuggestionsDialog.vue';
import RootNameDialog from '../components/library/RootNameDialog.vue';
import LocateDialog from '../components/files/LocateDialog.vue';
import AppTransport from '../components/player/AppTransport.vue';
import ReleaseDialogs from '../components/releases/ReleaseDialogs.vue';
import SongDialogs from '../components/songs/SongDialogs.vue';
import ConfirmHost from '../components/ui/ConfirmHost.vue';
import ToastHost from '../components/ui/ToastHost.vue';
import { useApi } from '../composables/useApi';
import { onMenuCommand } from '../composables/useEvents';
import { useImportWizard } from '../composables/useImportWizard';
import { useRail } from '../composables/useRail';
import { useReleaseDialogs } from '../composables/useReleaseDialogs';
import { useSession } from '../composables/useSession';
import { useSongDialogs } from '../composables/useSongDialogs';
import { useToast } from '../composables/useToast';
import { rememberToday } from '../composables/useToday';
import { intlLocaleOf } from '../i18n/locale';
import { releaseInks } from '../songs/ink';

const { t } = useI18n();
const api = useApi();
const route = useRoute();
const bare = computed(() => route.meta.bare === true);
const session = useSession();
const { rail, toggle } = useRail();
const releaseDialogs = useReleaseDialogs();
const songDialogs = useSongDialogs();
const importWizard = useImportWizard();
const toast = useToast();

const releases = ref<ReleasesView | null>(null);
const songs = ref<SongsView | null>(null);

void api.load('list-releases', {}, releases).catch(() => undefined);
void api.load('list-songs', {}, songs).catch(() => undefined);

watch(releases, (view) => {
    if (view !== null) {
        rememberToday(view.today);
    }
});

const inks = computed(() => releaseInks(songs.value?.songs ?? [], releases.value?.releases ?? []));

const cancelFileDrag = (event: DragEvent): void => {
    event.preventDefault();
};

const refuseFileDrop = (event: DragEvent): void => {
    const handled = event.defaultPrevented;
    event.preventDefault();
    if (!handled && (event.dataTransfer?.files.length ?? 0) > 0) {
        toast.info(t('files.drop.refused'));
    }
};

function onKeydown(event: KeyboardEvent): void {
    if (event.metaKey && event.ctrlKey && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        toggle();
    }
}

const stops = [
    onMenuCommand('new-release', () => {
        releaseDialogs.create();
    }),
    onMenuCommand('new-song', () => {
        songDialogs.add();
    }),
    onMenuCommand('import-song-folders', () => {
        importWizard.open();
    }),
];

onMounted(() => {
    window.addEventListener('dragover', cancelFileDrag);
    window.addEventListener('drop', refuseFileDrop);
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('dragover', cancelFileDrag);
    window.removeEventListener('drop', refuseFileDrop);
    window.removeEventListener('keydown', onKeydown);
    stops.forEach((stop) => {
        stop();
    });
});
</script>

<template>
    <ConfigProvider :locale="intlLocaleOf(session?.language ?? 'en')">
        <TooltipProvider :delay-duration="500" :skip-delay-duration="0">
            <div v-if="bare" class="shell shell--bare">
                <div class="shell__drag" />
                <main id="main" class="shell__main" tabindex="-1">
                    <RouterView />
                </main>
            </div>
            <div v-else :class="['shell', { 'shell--rail': rail }]">
                <a class="shell__skip" href="#main">{{ t('ui.skipToContent') }}</a>
                <AppSidebar class="shell__side" :rail="rail" :releases="releases" :inks="inks" @new-release="releaseDialogs.create()" />
                <AppTitlebar class="shell__strip" />
                <LibraryBanner class="shell__banner" />
                <main id="main" class="shell__main" tabindex="-1">
                    <RouterView />
                </main>
                <AppTransport class="shell__transport" />
            </div>
            <ReleaseDialogs />
            <SongDialogs />
            <LocateDialog />
            <EditLinkDialog />
            <ImportWizard />
            <LinkSuggestionsDialog />
            <RootNameDialog />
            <ConfirmHost />
            <ToastHost />
        </TooltipProvider>
    </ConfigProvider>
</template>

<style scoped>
.shell {
    display: grid;
    grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
    grid-template-rows: var(--titlebar-height) auto minmax(0, 1fr) auto;
    grid-template-areas:
        'side strip'
        'side banner'
        'side main'
        'side transport';
    height: 100vh;
    overflow: hidden;
}

.shell--bare {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: var(--titlebar-height) minmax(0, 1fr);
    grid-template-areas:
        'strip'
        'main';
}

.shell__drag {
    grid-area: strip;
    -webkit-app-region: drag;
}

.shell--rail {
    grid-template-columns: var(--rail-width) minmax(0, 1fr);
}

.shell__skip {
    position: absolute;
    top: -10rem;
    left: var(--space-4);
    z-index: var(--z-toast);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
}

.shell__skip:focus {
    top: var(--space-4);
}

.shell__side {
    grid-area: side;
}

.shell__strip {
    grid-area: strip;
}

.shell__banner {
    grid-area: banner;
}

.shell__transport {
    grid-area: transport;
}

.shell__main {
    grid-area: main;
    min-width: 0;
    padding: 0 var(--page-gutter) var(--space-8);
    overflow-y: auto;
    container: main / inline-size;
    outline: none;
}

.shell__main > :deep(*) {
    max-width: var(--page-max);
}

.shell--bare .shell__main {
    padding-left: 4rem;
}

@media (max-width: 48rem) {
    .shell--bare .shell__main {
        padding-inline: var(--page-gutter-narrow);
    }
}

.shell--rail .shell__main {
    padding-inline: var(--page-gutter-narrow);
}
</style>
