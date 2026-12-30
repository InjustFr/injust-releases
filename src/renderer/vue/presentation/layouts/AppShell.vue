<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { ConfigProvider, TooltipProvider } from 'reka-ui';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleasesView, SongsView } from '../../../../contract/views';
import AppSidebar from '../components/shell/AppSidebar.vue';
import AppTitlebar from '../components/shell/AppTitlebar.vue';
import ShortcutsSheet from '../components/shell/ShortcutsSheet.vue';
import EditLinkDialog from '../components/files/EditLinkDialog.vue';
import ImportWizard from '../components/library/ImportWizard.vue';
import LibraryBanner from '../components/library/LibraryBanner.vue';
import LinkSuggestionsDialog from '../components/library/LinkSuggestionsDialog.vue';
import RootNameDialog from '../components/library/RootNameDialog.vue';
import LocateDialog from '../components/files/LocateDialog.vue';
import AppTransport from '../components/player/AppTransport.vue';
import FootageDialogs from '../components/footage/FootageDialogs.vue';
import PublishingDialogs from '../components/publishing/PublishingDialogs.vue';
import PromotionReviewDialog from '../components/stats/PromotionReviewDialog.vue';
import StatsImportDialog from '../components/stats/StatsImportDialog.vue';
import ReleaseDialogs from '../components/releases/ReleaseDialogs.vue';
import SeriesDialogs from '../components/series/SeriesDialogs.vue';
import SheetDialogs from '../components/sheet/SheetDialogs.vue';
import SongDialogs from '../components/songs/SongDialogs.vue';
import ConfirmHost from '../components/ui/ConfirmHost.vue';
import ToastHost from '../components/ui/ToastHost.vue';
import { useApi } from '../../application/useApi';
import { useDataActions } from '../../application/useDataActions';
import { useShortcuts } from '../../application/useShortcuts';
import { translateError } from '../../domain/errors/translateError';
import { isShortcutsKey } from '../../domain/shell/shortcuts';
import { isTyping } from '../ui/roving';
import { onMenuCommand } from '../../application/useEvents';
import { useImportWizard } from '../../application/useImportWizard';
import { useRail } from '../composables/useRail';
import { useReleaseDialogs } from '../../application/useReleaseDialogs';
import { useSession } from '../../application/useSession';
import { useSongDialogs } from '../../application/useSongDialogs';
import { useStatsImport } from '../../application/useStatsImport';
import { useToast } from '../../application/useToast';
import { rememberToday } from '../../application/useToday';
import { intlLocaleOf } from '../../i18n/locale';
import { releaseInks } from '../../domain/songs/ink';
import { translatorOf } from '../../application/useTranslator';
import { useDates } from '../../application/useDates';
import { useKeepFocus } from '../composables/useKeepFocus';

const i18n = useI18n();
const { t } = i18n;
const translator = translatorOf({ t: (key, params) => t(key, params), te: (key) => i18n.te(key) });
const api = useApi();
const route = useRoute();
const router = useRouter();
const bare = computed(() => route.meta.bare === true);
const session = useSession();
const { rail, toggle } = useRail();
const releaseDialogs = useReleaseDialogs();
const songDialogs = useSongDialogs();
const importWizard = useImportWizard();
const statsImport = useStatsImport();
const data = useDataActions();
const shortcuts = useShortcuts();
const toast = useToast();

const releases = ref<ReleasesView | null>(null);
const songs = ref<SongsView | null>(null);

useDates();
useKeepFocus();

void api.load('list-releases', {}, releases).catch(() => undefined);
void api.load('list-songs', {}, songs).catch(() => undefined);

watch(releases, (view) => {
    if (view !== null) {
        rememberToday(view.today);
    }
});

const main = useTemplateRef<HTMLElement>('main');

function focusMain(): void {
    main.value?.scrollTo({ top: 0 });
    main.value?.focus({ preventScroll: true });
}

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
    } else if (
        isShortcutsKey(event) &&
        !isTyping(event.target) &&
        document.querySelector('[role="dialog"], [role="alertdialog"]') === null
    ) {
        event.preventDefault();
        shortcuts.open();
    }
}

watch(
    () => route.name,
    (name) => {
        api.act('set-page-context', { linkFiles: name === 'song' || name === 'release' }).catch(() => undefined);
    },
    { immediate: true },
);

function showBootNotice(): void {
    const notice = session.value?.bootNotice ?? null;
    if (notice === null) {
        return;
    }
    if (notice.type === 'restored') {
        toast.success(t('settings.boot.restored', { n: notice.rows }));
    } else {
        toast.error(
            t('settings.boot.failed', {
                error: translateError(notice.error, translator),
            }),
        );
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
    onMenuCommand('import-stats-files', () => {
        void router.push({ path: '/publishing', query: { tab: 'stats' } }).then(() => statsImport.choose());
    }),
    onMenuCommand('back-up-now', () => {
        void data.backUpNow();
    }),
    onMenuCommand('export-data', () => {
        void data.exportData();
    }),
    onMenuCommand('restore-from-export', () => {
        void data.restore();
    }),
    onMenuCommand('show-shortcuts', () => {
        shortcuts.open();
    }),
];

onMounted(() => {
    showBootNotice();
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
                <a class="shell__skip" href="#main" @click.prevent="focusMain">{{ t('ui.skipToContent') }}</a>
                <AppSidebar class="shell__side" :rail="rail" :releases="releases" :inks="inks" @new-release="releaseDialogs.create()" />
                <AppTitlebar class="shell__strip" />
                <LibraryBanner class="shell__banner" />
                <main id="main" ref="main" class="shell__main" tabindex="-1">
                    <RouterView />
                </main>
                <AppTransport class="shell__transport" />
            </div>
            <ReleaseDialogs />
            <SongDialogs />
            <PublishingDialogs />
            <StatsImportDialog />
            <PromotionReviewDialog />
            <SheetDialogs />
            <FootageDialogs />
            <SeriesDialogs />
            <LocateDialog />
            <EditLinkDialog />
            <ImportWizard />
            <LinkSuggestionsDialog />
            <RootNameDialog />
            <ShortcutsSheet />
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
    left: calc(var(--sidebar-width) + var(--page-gutter));
    z-index: var(--z-toast);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
}

.shell__skip:focus {
    top: calc(var(--titlebar-height) + var(--space-2));
}

.shell--rail .shell__skip {
    left: calc(var(--rail-width) + var(--page-gutter-narrow));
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
    position: relative;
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
