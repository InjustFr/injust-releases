<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TabsContent, TabsRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { FootageView, Platform, PromotionPhase, PublishingView, ReleasesView, SongsView, StatsView } from '../../../../contract/views';
import FootageTab from '../components/footage/FootageTab.vue';
import PostChecklist from '../components/publishing/PostChecklist.vue';
import PostList from '../components/publishing/PostList.vue';
import PublishingTabs from '../components/publishing/PublishingTabs.vue';
import NextShoot from '../components/publishing/NextShoot.vue';
import ToCut from '../components/publishing/ToCut.vue';
import RotationList from '../components/publishing/RotationList.vue';
import SeriesTab from '../components/series/SeriesTab.vue';
import ShootList from '../components/publishing/ShootList.vue';
import StatsTab from '../components/stats/StatsTab.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import RowMenu from '../components/ui/RowMenu.vue';
import { unsortedCount } from '../../domain/footage/groups';
import { publishingLede, type CadencePart, type RotationPart } from '../../domain/publishing/lede';
import { toCut } from '../../domain/publishing/shoot';
import { publishingTabAt, publishingTabOf, type PublishingTab } from '../../domain/publishing/tabs';
import { inkOf, type Ink } from '../../domain/songs/ink';
import { isTyping } from '../ui/roving';
import type { MenuEntry } from '../../domain/ui/menu';
import { useApi } from '../../application/useApi';
import { useDayFormat } from '../../application/useDayFormat';
import { usePublishingDialogs } from '../../application/usePublishingDialogs';
import { useSeriesDialogs } from '../../application/useSeriesDialogs';
import { useToast } from '../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const route = useRoute();
const router = useRouter();
const format = useDayFormat();
const dialogs = usePublishingDialogs();
const seriesDialogs = useSeriesDialogs();

const view = ref<PublishingView | null>(null);
const songs = ref<SongsView | null>(null);
const releases = ref<ReleasesView | null>(null);
const footage = ref<FootageView | null>(null);
const list = ref<InstanceType<typeof PostList> | null>(null);
const stats = ref<StatsView | null>(null);

void api
    .load('show-publishing', {}, view, (error) => {
        toast.failure(error, t('common.unexpected'));
    })
    .catch(() => undefined);
void api.load('list-songs', {}, songs).catch(() => undefined);
void api.load('list-releases', {}, releases).catch(() => undefined);
void api.load('show-stats', {}, stats).catch(() => undefined);
void api.load('show-footage', {}, footage).catch(() => undefined);

const tab = computed<PublishingTab>({
    get: () => publishingTabOf(route.query['tab']),
    set: (value) => {
        void router.replace({ query: { ...route.query, tab: value === 'plan' ? undefined : value }, hash: '' });
    },
});
const unsorted = computed(() => unsortedCount(footage.value?.clips ?? []));

const today = computed(() => view.value?.today ?? '');
const cutList = computed(() => (view.value === null ? [] : toCut(view.value)));
const inks = computed<ReadonlyMap<string, Ink>>(() => new Map((songs.value?.songs ?? []).map((song) => [song.id, inkOf(song)])));
const covers = computed<ReadonlyMap<string, string | null>>(
    () => new Map((releases.value?.releases ?? []).map((release) => [release.id, release.coverLinkId])),
);
const phases = computed<ReadonlyMap<string, PromotionPhase>>(
    () =>
        new Map(
            [...(view.value?.songs ?? []), ...(view.value?.stopped ?? [])].flatMap((song) =>
                song.phase === null ? [] : [[song.song.id, song.phase] as const],
            ),
        ),
);

const platformName = (platform: Platform): string => t(`publishing.platform.${platform}`);
const day = (value: string): string => format.value.day(value, today.value);

function cadenceText(part: CadencePart): string {
    if (part.key === 'publishing.lede.cadenceOne') {
        return t(part.key, { n: part.n, first: platformName(part.first) }, part.n);
    }
    return t(part.key, { n: part.n, first: platformName(part.first), others: format.value.list(part.others.map(platformName)) }, part.n);
}

function rotationText(part: RotationPart): string {
    switch (part.key) {
        case 'publishing.lede.rotation':
            return t(part.key, { songs: format.value.list(part.songs) }, part.songs.length);
        case 'publishing.lede.rotationJoins':
            return t(part.key, { songs: format.value.list(part.songs), song: part.song, day: day(part.day) }, part.songs.length);
        case 'publishing.lede.waiting':
            return t(part.key, { song: part.song, day: day(part.day) });
        default:
            return t(part.key);
    }
}

const lede = computed(() => {
    if (view.value === null) {
        return null;
    }
    const [cadence, rotation] = publishingLede(view.value);
    return `${cadenceText(cadence)} ${rotationText(rotation)}`;
});

const hasPosts = computed(() => (view.value?.posts.length ?? 0) + (view.value?.missed.length ?? 0) + (view.value?.late.length ?? 0) > 0);
const hasSongs = computed(() => (view.value?.songs.length ?? 0) + (view.value?.stopped.length ?? 0) > 0);
const empty = computed(() => view.value !== null && !hasPosts.value && !hasSongs.value);
const nothingBefore = computed(() => {
    const current = view.value;
    if (current === null || current.songs.some((song) => song.state === 'active')) {
        return null;
    }
    const joins = current.songs
        .filter((song) => song.state === 'waiting' && song.joinsOn !== null)
        .map((song) => song.joinsOn ?? '')
        .sort()[0];
    return joins === undefined ? null : t('publishing.nothingBefore', { day: day(joins) });
});

const headerMenu = computed<MenuEntry[]>(() => [
    {
        id: 'open',
        label: t('publishing.settingsLink'),
        run: () => void router.push({ path: '/settings', hash: '#publishing' }),
    },
]);

async function focusPost(): Promise<void> {
    const hash = route.hash.startsWith('#post-') ? decodeURIComponent(route.hash.slice('#post-'.length)) : null;
    if (hash === null || view.value === null || list.value === null) {
        return;
    }
    list.value.reveal(hash);
    await nextTick();
    const row = document.querySelector<HTMLElement>(`[data-post-key="${CSS.escape(hash)}"] [data-post-row]`);
    if (row === null) {
        return;
    }
    row.scrollIntoView({ block: 'center' });
    row.focus({ preventScroll: true });
    if (route.query['edit'] === '1') {
        const post = [...view.value.late, ...view.value.missed, ...view.value.posts].find((candidate) => candidate.key === hash);
        if (post !== undefined) {
            dialogs.edit(post, post.song === null ? null : (phases.value.get(post.song.id) ?? null));
        }
        void router.replace({ path: route.path, hash: route.hash });
    }
}

watch(
    () => [route.hash, view.value !== null, list.value !== null] as const,
    () => {
        void focusPost();
    },
);

function onKeydown(event: KeyboardEvent): void {
    if (event.metaKey && event.altKey && !event.ctrlKey && !event.shiftKey) {
        const next = publishingTabAt(event.code);
        if (next !== null) {
            event.preventDefault();
            tab.value = next;
        }
        return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) {
        return;
    }
    if (event.key === 'n' && tab.value === 'plan') {
        event.preventDefault();
        dialogs.add();
    } else if (event.key === 'n' && tab.value === 'series') {
        event.preventDefault();
        seriesDialogs.create();
    }
}

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
    <div class="publishing-page">
        <TabsRoot v-model="tab" :unmount-on-hide="true" activation-mode="manual">
            <PageHeader :title="t('publishing.title')" :lede="lede">
                <template v-if="tab === 'plan'" #actions>
                    <BaseButton size="compact" @click="dialogs.add()">{{ t('publishing.addPost') }}</BaseButton>
                    <div class="publishing-page__menu"><RowMenu :items="headerMenu" /></div>
                </template>
                <template v-else-if="tab === 'series'" #actions>
                    <BaseButton size="compact" @click="seriesDialogs.create()">{{ t('series.newSeries') }}</BaseButton>
                </template>
                <template #tabs>
                    <PublishingTabs :unsorted="unsorted" :to-match="stats?.unmatchedCount ?? 0" />
                </template>
            </PageHeader>
            <TabsContent value="plan" class="publishing-page__panel" tabindex="-1">
                <EmptyState v-if="empty" class="publishing-page__empty" :text="t('publishing.empty')">
                    <BaseButton variant="primary" @click="dialogs.promote()">{{ t('publishing.promoteSong') }}</BaseButton>
                    <BaseButton @click="router.push('/releases')">{{ t('publishing.openReleases') }}</BaseButton>
                </EmptyState>
                <div v-else-if="view !== null" class="publishing-page__columns">
                    <section class="publishing-page__posts" aria-labelledby="publishing-posts">
                        <h2 id="publishing-posts" class="publishing-page__heading">{{ t('publishing.posts') }}</h2>
                        <PostList ref="list" :view="view" :inks="inks" :covers="covers" :phases="phases" :nothing-before="nothingBefore" />
                    </section>
                    <div class="publishing-page__side">
                        <section aria-labelledby="publishing-rotation">
                            <h2 id="publishing-rotation" class="publishing-page__heading">{{ t('publishing.rotation.title') }}</h2>
                            <RotationList :view="view" :inks="inks" />
                        </section>
                        <section v-if="view.nextShoots.length > 0" aria-labelledby="publishing-next-shoot">
                            <h2 id="publishing-next-shoot" class="publishing-page__heading">{{ t('publishing.shoot.title') }}</h2>
                            <div class="publishing-page__next-shoots">
                                <NextShoot v-for="shoot in view.nextShoots" :key="shoot.series?.id ?? ''" :shoot="shoot" :today="today" />
                            </div>
                        </section>
                        <section v-if="cutList.length > 0" aria-labelledby="publishing-to-cut">
                            <h2 id="publishing-to-cut" class="publishing-page__heading">{{ t('publishing.toCut.title') }}</h2>
                            <ToCut :videos="cutList" :today="today" />
                        </section>
                        <section v-if="view.shoots.length > 0" aria-labelledby="publishing-shoots">
                            <h2 id="publishing-shoots" class="publishing-page__heading">{{ t('publishing.shoots') }}</h2>
                            <ShootList :shoots="view.shoots" :today="today" :covers="covers" />
                        </section>
                        <PostChecklist :platforms="view.settings.platforms" />
                    </div>
                </div>
            </TabsContent>
            <TabsContent value="footage" class="publishing-page__panel" tabindex="-1">
                <FootageTab v-if="footage !== null" :view="footage" :inks="inks" :covers="covers" />
            </TabsContent>
            <TabsContent value="stats" class="publishing-page__panel" tabindex="-1">
                <StatsTab />
            </TabsContent>
            <TabsContent value="series" class="publishing-page__panel" tabindex="-1">
                <SeriesTab :inks="inks" :covers="covers" />
            </TabsContent>
        </TabsRoot>
    </div>
</template>

<style scoped>
.publishing-page {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.publishing-page__menu {
    display: contents;
}

.publishing-page__panel {
    min-width: 0;
    padding-top: var(--space-5);
}

.publishing-page__columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-7);
}

.publishing-page__posts,
.publishing-page__side {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.publishing-page__side {
    gap: var(--space-7);
}

.publishing-page__next-shoots {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.publishing-page__heading {
    margin-bottom: var(--space-4);
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

@container main (min-width: 60rem) {
    .publishing-page__columns {
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
        gap: 3rem;
    }
}
</style>
