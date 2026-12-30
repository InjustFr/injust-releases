<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Info, Plus } from '@lucide/vue';
import { TabsContent, TabsIndicator, TabsList, TabsRoot, TabsTrigger, ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, SongsView } from '../../../../contract/views';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import PageSection from '../components/ui/PageSection.vue';
import RowMenu from '../components/ui/RowMenu.vue';
import AddStepDialog from '../components/plan/AddStepDialog.vue';
import EditStepDialog from '../components/plan/EditStepDialog.vue';
import MoveStepDialog from '../components/plan/MoveStepDialog.vue';
import TemplateUpdateDialog from '../components/plan/TemplateUpdateDialog.vue';
import ReleasePlan from '../components/plan/ReleasePlan.vue';
import AttachSingleDialog from '../components/release/AttachSingleDialog.vue';
import CatchUpBanner from '../components/release/CatchUpBanner.vue';
import NextOnPlan from '../components/release/NextOnPlan.vue';
import PromoteSingleDialog from '../components/release/PromoteSingleDialog.vue';
import ReleaseFacts from '../components/release/ReleaseFacts.vue';
import ReleaseFiles from '../components/release/ReleaseFiles.vue';
import ReleaseFlat from '../components/release/ReleaseFlat.vue';
import ReleaseNotes from '../components/release/ReleaseNotes.vue';
import WarningList from '../components/release/WarningList.vue';
import ReleaseResults from '../components/stats/ReleaseResults.vue';
import ReleaseSheet from '../components/sheet/ReleaseSheet.vue';
import type { ApiError } from '../../domain/errors/ApiError';
import { folderOf } from '../../domain/releases/facts';
import { releaseFiles } from '../../domain/releases/files';
import { releaseLede, type LedeClause } from '../../domain/releases/lede';
import { isOut } from '../../domain/stats/release';
import { isTyping } from '../ui/roving';
import { SEPARATOR, type MenuEntry } from '../../domain/ui/menu';
import { useApi } from '../../application/useApi';
import { useDayFormat } from '../../application/useDayFormat';
import { useDropTarget } from '../composables/useDropTarget';
import { onMenuCommand } from '../../application/useEvents';
import { useLocate } from '../../application/useLocate';
import { usePromotionReview } from '../../application/usePromotionReview';
import { useReleaseActions } from '../../application/useReleaseActions';
import { useReleaseDialogs } from '../../application/useReleaseDialogs';
import { useSheetDialogs } from '../../application/useSheetDialogs';
import { provideReleasePage } from '../../application/useReleasePage';
import { useToast } from '../../application/useToast';
import FindFilesMenu from '../components/release/FindFilesMenu.vue';

type Tab = 'overview' | 'plan' | 'files' | 'sheet';
type PlanView = 'weeks' | 'phases';

const TABS: readonly Tab[] = ['overview', 'plan', 'files', 'sheet'];

const { t } = useI18n();
const api = useApi();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const dialogs = useReleaseDialogs();
const actions = useReleaseActions();
const locate = useLocate();
const review = usePromotionReview();
const sheetDialogs = useSheetDialogs();

const release = ref<ReleaseDetailView | null>(null);
const songs = ref<SongsView | null>(null);
const id = computed(() => (typeof route.params['id'] === 'string' ? route.params['id'] : ''));
const page = provideReleasePage(release);

function failed(error: ApiError): void {
    toast.error(error.message);
    if (error.isNotFound()) {
        void router.replace('/releases');
    }
}

watch(
    id,
    (value) => {
        release.value = null;
        if (value !== '') {
            void api.load('show-release', { id: value }, release, failed).catch(() => undefined);
        }
    },
    { immediate: true },
);
void api.load('list-songs', {}, songs).catch(() => undefined);

const tab = computed<Tab>({
    get: () => {
        const value = route.query['tab'];
        return typeof value === 'string' && (TABS as readonly string[]).includes(value) ? (value as Tab) : 'overview';
    },
    set: (value) => {
        void router.replace({ query: { ...route.query, tab: value === 'overview' ? undefined : value }, hash: '' });
    },
});

const planView = computed<PlanView>({
    get: () => (route.query['plan'] === 'phases' ? 'phases' : 'weeks'),
    set: (value) => {
        void router.replace({ query: { ...route.query, plan: value === 'weeks' ? undefined : value }, hash: '' });
    },
});

const clauseText = (clause: LedeClause): string => {
    switch (clause.key) {
        case 'release.lede.collection':
        case 'release.lede.collectionAlone':
            return t(clause.key, { type: t(`releases.types.${clause.type}`), n: clause.count }, clause.count);
        case 'release.lede.singleOf':
        case 'release.lede.singleOfAlone':
            return t(clause.key, { parent: clause.parent });
        case 'release.lede.outOn':
            return t(clause.key, { longDate: format.value.longDate(clause.day), n: clause.count });
        case 'release.lede.beforeParent':
            return t(clause.key, {
                longDate: format.value.longDate(clause.day),
                weeks: clause.weeks,
                parentType: t(`releases.noun.${clause.parentType}`),
            });
        case 'release.lede.tomorrow':
        case 'release.lede.outSince':
            return t(clause.key, { longDate: format.value.longDate(clause.day) });
        case 'release.lede.outFor':
            return t(clause.key, { longDate: format.value.longDate(clause.day), n: clause.count }, clause.count);
        case 'release.lede.late':
            return t(clause.key, { n: clause.count }, clause.count);
        default:
            return t(clause.key);
    }
};

const lede = computed(() => {
    const current = release.value;
    if (current === null) {
        return null;
    }
    return releaseLede({ ...current, lateCount: current.plan.overdueCount })
        .map(clauseText)
        .join(' ');
});

const fileCount = computed(() => (release.value === null ? 0 : releaseFiles(release.value.files, release.value.plan.steps).count));
const folder = computed(() => (release.value === null ? null : folderOf(release.value.files)));

function showFolder(): void {
    const link = folder.value;
    if (link === null) {
        return;
    }
    if (link.missing) {
        locate.open(link, release.value?.files ?? []);
        return;
    }
    api.act('reveal-linked-file', { linkId: link.id }).catch((error: unknown) => {
        toast.failure(error, t('common.unexpected'));
    });
}

const menu = computed<MenuEntry[]>(() => {
    const current = release.value;
    if (current === null) {
        return [];
    }
    const entries: MenuEntry[] = [
        {
            id: 'edit-release',
            label: t('release.editRelease'),
            run: () => {
                dialogs.edit(current);
            },
        },
        {
            id: 'change-type',
            label: t('release.changeType'),
            run: () => {
                dialogs.changeType(current);
            },
        },
        {
            id: 'edit-genres',
            label: t('sheet.genres.menu'),
            run: () => {
                sheetDialogs.genres(current);
            },
        },
        {
            id: 'open-sheet',
            label: t('sheet.menu.openSheet'),
            run: () => {
                tab.value = 'sheet';
            },
        },
    ];
    if (current.type === 'single' && current.parent === null) {
        entries.push({
            id: 'attach-single',
            label: t('release.attach'),
            run: () => {
                page.dialogs.attaching = true;
            },
        });
    }
    if (current.parent !== null) {
        entries.push({ id: 'detach-single', label: t('release.detach', { parent: current.parent.title }), run: () => void page.detach() });
    }
    if (current.plan.steps.some((step) => step.review)) {
        entries.push({
            id: 'review-songs',
            label: t('stats.review.open'),
            run: () => {
                review.open(current.id);
            },
        });
    }
    entries.push({ id: 'restore-template', label: t('release.restoreTemplate'), run: () => void page.restoreTemplate() });
    if (folder.value !== null) {
        entries.push({ id: 'show-folder', label: t('release.showFolder'), run: showFolder });
    }
    entries.push(SEPARATOR, {
        id: 'delete-release',
        label: t('release.delete'),
        danger: true,
        run: () => void actions.remove(current),
    });
    return entries;
});

const drop = useDropTarget((paths) => page.linkToRelease(paths));

function locateLink(linkId: string): void {
    const files = release.value?.files ?? [];
    const link = files.find((file) => file.id === linkId);
    if (link !== undefined) {
        locate.open(link, files);
    }
}

function openFile(linkId: string): void {
    api.act('open-linked-file', { linkId }).catch((error: unknown) => {
        toast.failure(error, t('common.unexpected'));
    });
}

function compose(): void {
    if (tab.value === 'plan') {
        page.dialogs.addingStep = true;
    } else if (tab.value === 'overview') {
        page.composeRequests.value += 1;
    }
}

async function openTracklist(): Promise<void> {
    tab.value = 'overview';
    await router.isReady();
    document.querySelector<HTMLElement>('.track-row')?.focus();
}

function onKeydown(event: KeyboardEvent): void {
    if (release.value === null) {
        return;
    }
    if (event.metaKey && event.altKey && !event.ctrlKey && ['1', '2', '3', '4'].includes(event.code.replace('Digit', ''))) {
        const index = Number(event.code.replace('Digit', '')) - 1;
        const next = TABS[index];
        if (next !== undefined) {
            event.preventDefault();
            tab.value = next;
        }
        return;
    }
    if (event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        void page.linkToRelease();
        return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) {
        return;
    }
    if (event.key === 'n') {
        event.preventDefault();
        compose();
    }
}

const stopLinkCommand = onMenuCommand('link-files', () => {
    void page.linkToRelease();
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
    <div :class="['release-page', { 'release-page--drop': drop.active.value }]" v-on="drop.on">
        <TabsRoot v-model="tab" :unmount-on-hide="true" activation-mode="manual">
            <PageHeader :title="release?.title ?? ''" :lede="lede">
                <template v-if="release !== null" #actions>
                    <BaseButton
                        :variant="release.releaseOn === null ? 'primary' : 'secondary'"
                        size="compact"
                        @click="dialogs.reschedule(release)"
                    >
                        {{ release.releaseOn === null ? t('release.setReleaseDate') : t('release.changeReleaseDate') }}
                    </BaseButton>
                    <RowMenu :items="menu" />
                </template>
                <template v-if="release !== null" #tabs>
                    <div class="release-page__bar">
                        <TabsList class="release-page__tabs" :aria-label="t('release.tabs.label')">
                            <TabsTrigger value="overview" class="release-page__tab">{{ t('release.tabs.overview') }}</TabsTrigger>
                            <TabsTrigger value="plan" class="release-page__tab">
                                <span>{{ t('release.tabs.plan') }}</span>
                                <span v-if="release.plan.overdueCount > 0" class="release-page__tab-late">{{
                                    t('release.tabs.late', { n: release.plan.overdueCount })
                                }}</span>
                            </TabsTrigger>
                            <TabsTrigger value="files" class="release-page__tab">
                                <span>{{ t('release.tabs.files') }}</span>
                                <span v-if="fileCount > 0" class="release-page__tab-count tnum">{{ fileCount }}</span>
                            </TabsTrigger>
                            <TabsTrigger value="sheet" class="release-page__tab">
                                <span>{{ t('sheet.tab') }}</span>
                                <span v-if="release.sheet.toFill > 0" class="release-page__tab-fill tnum">{{
                                    t('sheet.tabCount', { n: release.sheet.toFill })
                                }}</span>
                            </TabsTrigger>
                            <TabsIndicator class="visually-hidden" />
                        </TabsList>
                        <div v-if="tab === 'plan' && release.plan.steps.length > 0" class="release-page__tools">
                            <ToggleGroupRoot
                                v-model="planView"
                                type="single"
                                class="release-page__toggle"
                                :aria-label="t('plan.view.label')"
                            >
                                <ToggleGroupItem value="weeks" class="release-page__segment">{{ t('plan.view.weeks') }}</ToggleGroupItem>
                                <ToggleGroupItem value="phases" class="release-page__segment">{{ t('plan.view.phases') }}</ToggleGroupItem>
                            </ToggleGroupRoot>
                            <BaseButton size="compact" @click="page.dialogs.addingStep = true">
                                <Plus class="release-page__plus" aria-hidden="true" />{{ t('plan.addStep') }}
                            </BaseButton>
                        </div>
                        <div v-else-if="tab === 'files'" class="release-page__tools">
                            <FindFilesMenu />
                            <BaseButton size="compact" @click="page.linkToRelease()">{{ t('files.linkFiles') }}</BaseButton>
                        </div>
                    </div>
                </template>
            </PageHeader>

            <template v-if="release !== null">
                <TabsContent value="overview" class="release-page__panel" tabindex="-1">
                    <p v-if="page.p13Shown.value" class="release-page__notice">
                        <Info class="release-page__notice-icon" aria-hidden="true" />
                        <span>{{ t('release.p13.tracklist', { title: release.title }) }}</span>
                    </p>
                    <div class="release-overview">
                        <div class="release-overview__top">
                            <ReleaseFlat
                                :release="release"
                                :songs="songs?.songs ?? []"
                                editable
                                @link="page.linkArtwork()"
                                @drop="page.linkArtwork($event)"
                                @locate="locateLink"
                                @open="openFile"
                            />
                            <div class="release-overview__side">
                                <ReleaseFacts :release="release" />
                                <NextOnPlan @open="tab = 'plan'" />
                            </div>
                        </div>
                        <CatchUpBanner v-if="release.plan.overdueCount >= 3" />
                        <PageSection v-if="release.warnings.length > 0" :title="t('release.checks')">
                            <WarningList :release="release" @plan="tab = 'plan'" @add-songs="compose" @tracklist="openTracklist" />
                        </PageSection>
                        <ReleaseResults
                            v-if="release.results !== null && isOut(release.releaseOn, release.today)"
                            :results="release.results"
                            :today="release.today"
                        />
                        <ReleaseNotes :release="release" />
                    </div>
                </TabsContent>
                <TabsContent value="plan" class="release-page__panel" tabindex="-1">
                    <ReleasePlan :view="planView" />
                </TabsContent>
                <TabsContent value="files" class="release-page__panel" tabindex="-1">
                    <ReleaseFiles :release="release" />
                </TabsContent>
                <TabsContent value="sheet" class="release-page__panel" tabindex="-1">
                    <ReleaseSheet :release="release" @tracklist="openTracklist" @files="tab = 'files'" />
                </TabsContent>
            </template>
        </TabsRoot>
        <p v-if="drop.active.value && release !== null" class="release-page__caption" aria-live="polite">
            <span>{{ t('files.drop.release', { n: drop.count.value, target: release.title }, drop.count.value) }}</span>
            <span class="release-page__safe">{{ t('files.drop.safe') }}</span>
        </p>
        <PromoteSingleDialog />
        <AttachSingleDialog />
        <AddStepDialog />
        <EditStepDialog />
        <MoveStepDialog />
        <TemplateUpdateDialog />
    </div>
</template>

<style scoped>
.release-page {
    position: relative;
    min-height: 100%;
}

.release-page--drop::after {
    position: absolute;
    inset: 0 calc(-1 * var(--space-3));
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}

.release-page__caption {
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

.release-page__safe {
    color: var(--color-muted);
    font-weight: 400;
}

.release-page__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-3);
    border-bottom: var(--rule) solid var(--color-rule);
}

.release-page__tabs {
    display: flex;
    gap: var(--space-1);
}

.release-page__tab {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-2);
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-muted);
    font: 500 var(--text-ui) / var(--control-height) var(--font-sleeve);
    white-space: nowrap;
}

.release-page__tab:hover {
    background: var(--color-hover);
}

.release-page__tab[data-state='active'] {
    background: var(--color-selected);
    color: var(--color-ink);
    font-weight: 600;
}

.release-page__tab-late {
    color: var(--color-late);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.release-page__tab-fill {
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.release-page__tab-count {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.release-page__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
}

.release-page__toggle {
    display: inline-flex;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
}

.release-page__segment {
    height: calc(var(--control-height-compact) - 0.375rem);
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc(var(--radius-control) - 0.125rem);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    transition: background var(--duration-overlay) var(--ease-out);
}

.release-page__segment[data-state='on'] {
    background: var(--color-selected);
    font-weight: 600;
}

.release-page__plus {
    width: 0.875rem;
    height: 0.875rem;
}

.release-page__panel {
    padding-top: var(--space-5);
}

.release-page__notice {
    display: flex;
    gap: var(--space-2);
    max-width: 48rem;
    margin-bottom: var(--space-4);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.release-page__notice-icon {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    margin-top: 0.125rem;
}

.release-overview {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    container: overview flat / inline-size;
}

.release-overview__top {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.release-overview__side {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
    max-width: 36rem;
}

@container overview (min-width: 70rem) {
    .release-overview__top {
        display: grid;
        grid-template-columns: auto minmax(18rem, 26rem);
        align-items: start;
        gap: var(--space-7);
    }

    .release-overview__side {
        padding-top: var(--space-1);
    }
}
</style>
