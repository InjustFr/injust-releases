<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TabsContent, TabsRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { StatGroupRowView, StatImportView, StatRowView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import EmptyState from '../ui/EmptyState.vue';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import AllMonthChart from './AllMonthChart.vue';
import AllTable from './AllTable.vue';
import DailyChart from './DailyChart.vue';
import GroupTables from './GroupTables.vue';
import MatchPostDialog from './MatchPostDialog.vue';
import MatchSongDialog from './MatchSongDialog.vue';
import MonthChart from './MonthChart.vue';
import OverviewTables from './OverviewTables.vue';
import SpotifySongsTable from './SpotifySongsTable.vue';
import StatRowItem from './StatRowItem.vue';
import StatsConnectionLine from './StatsConnectionLine.vue';
import StatsHowTo from './StatsHowTo.vue';
import StatsTabs from './StatsTabs.vue';
import VideosTable from './VideosTable.vue';
import { coverageOf } from '../../../domain/stats/figures';
import { postedNotTicked } from '../../../domain/stats/posted';
import { statsTabOf, statsTabs, type StatsTabId } from '../../../domain/stats/tabs';
import { inkOf, type Ink } from '../../../domain/songs/ink';
import { rovingTarget } from '../../ui/roving';
import type { MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useDropTarget } from '../../composables/useDropTarget';
import { usePostActions } from '../../../application/usePostActions';
import { useStatActions, useStatsViews } from '../../../application/useStatActions';
import { useStatsConnection } from '../../../application/useStatsConnection';
import { useStatsImport } from '../../../application/useStatsImport';
import { useStatText } from '../../../application/useStatText';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const format = useDayFormat();
const text = useStatText();
const statsImport = useStatsImport();
const actions = useStatActions();
const { update } = useStatsConnection();
const postActions = usePostActions();
const contextMenu = useContextMenu();
const { view, songs } = useStatsViews();

const matchingSong = ref<StatRowView | null>(null);
const matchingPost = ref<StatRowView | null>(null);
const howTo = ref(false);
const focused = ref(0);
const list = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);

const today = computed(() => view.value?.today ?? '');
const empty = computed(() => view.value !== null && view.value.imports.length === 0);
const inks = computed<ReadonlyMap<string, Ink>>(() => new Map((songs.value?.songs ?? []).map((song) => [song.id, inkOf(song)])));
const coverage = computed(() => coverageOf((view.value?.imports ?? []).filter((entry) => !entry.setAside)));
const connections = computed(() => (view.value?.connections ?? []).filter((connection) => connection.state !== 'disconnected'));
const lede = computed(() => {
    const [first, second] = connections.value.map((connection) => t(`stats.source.${connection.platform}`));
    if (first === undefined) {
        return t('stats.lede');
    }
    return t('stats.ledeConnected', { platforms: second === undefined ? first : t('stats.lede_and', { first, second }) });
});
const updatable = computed(() => connections.value.some((connection) => connection.state === 'connected'));
const updating = computed(() => connections.value.some((connection) => connection.running));
const coverageLine = computed(() =>
    coverage.value.known.length === 0 ? null : t('stats.coverageLine', { list: text.coverageText(coverage.value.known, today.value) }),
);
const missingLine = computed(() =>
    coverage.value.missing.map((source) => t('stats.coverageNone', { source: text.sourceName(source) })).join(' '),
);
const coverageText = computed(() => [coverageLine.value ?? '', missingLine.value].filter((part) => part !== '').join(' '));
const foldedLine = computed(() => {
    const counts = [
        ['ignored', view.value?.ignoredCount ?? 0],
        ['photos', view.value?.notVideoCount ?? 0],
    ] as const;
    const terms = counts.filter(([, n]) => n > 0).map(([key, n]) => t(`stats.foldedTerms.${key}`, { n: format.value.number(n) }, n));
    return t('stats.folded', { terms: terms.join(', ') });
});
const posted = computed(() => postedNotTicked(view.value?.postedNotTicked ?? []));
const shown = computed(() => (view.value === null ? [] : statsTabs(view.value)));
const tab = computed<StatsTabId>({
    get: () => (route.hash.startsWith('#row-') ? 'files' : statsTabOf(route.query['view'], shown.value)),
    set: (value) => void openTab(value),
});

function openTab(value: StatsTabId): ReturnType<typeof router.replace> {
    return router.replace({ query: { ...route.query, view: value === shown.value[0] ? undefined : value }, hash: '' });
}

const panelRendered = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const seriesName = (row: StatGroupRowView): string => row.name ?? t('stats.bySeries.none');
const songName = (row: StatGroupRowView): string => row.name ?? t('stats.unknown');
const kindName = (row: StatGroupRowView): string => t(`postKinds.${row.id ?? ''}.name`);

watch(empty, (value) => {
    howTo.value = value;
});

const drop = useDropTarget((paths) => {
    statsImport.preview(paths);
});

let returnFocus = false;

const firstHeading = (): HTMLElement | null => root.value?.querySelector<HTMLElement>('.stats__heading[tabindex]') ?? null;

function inList(element: Element | null): element is HTMLElement {
    return element instanceof HTMLElement && list.value?.contains(element) === true;
}

async function restoreFocus(): Promise<void> {
    await nextTick();
    const rows = rowElements();
    const target = rows[Math.min(focused.value, rows.length - 1)] ?? firstHeading();
    target?.focus({ preventScroll: rows.length > 0 });
}

function ignore(row: StatRowView): void {
    void actions.ignore(row);
}

function openSong(row: StatRowView): void {
    returnFocus = inList(document.activeElement);
    matchingSong.value = row;
}

function openPost(row: StatRowView): void {
    returnFocus = inList(document.activeElement);
    matchingPost.value = row;
}

watch(
    () => view.value?.unmatched.map((row) => row.id).join('|') ?? '',
    async () => {
        const length = view.value?.unmatched.length ?? 0;
        focused.value = length === 0 ? 0 : Math.min(focused.value, length - 1);
        const active = document.activeElement;
        if (!inList(active)) {
            return;
        }
        await nextTick();
        if (!active.isConnected) {
            await restoreFocus();
        }
    },
);

watch(
    () => matchingSong.value === null && matchingPost.value === null,
    async (closed) => {
        if (!closed || !returnFocus) {
            return;
        }
        returnFocus = false;
        for (let tries = 0; tries < 40 && document.querySelector('[role="dialog"]') !== null; tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 25));
        }
        if (document.activeElement === null || document.activeElement === document.body) {
            await restoreFocus();
        }
    },
);

function fileLine(entry: StatImportView): string {
    const params = { format: t(`stats.format.${entry.format}`), day: format.value.day(entry.asOf, today.value), n: entry.rows };
    if (entry.format === 'ig_fetched' || entry.format === 'yt_fetched') {
        return t('stats.files.fetched', params);
    }
    if (entry.song !== null) {
        return t('stats.files.song', { ...params, song: entry.song.title }, entry.rows);
    }
    if (entry.period !== null) {
        return t('stats.files.period', { ...params, period: text.periodName(entry.period) }, entry.rows);
    }
    return t('stats.files.line', params, entry.rows);
}

const fileName = (entry: StatImportView): string => (entry.entry === null ? entry.name : `${entry.name} › ${entry.entry}`);

const fileMenu = (entry: StatImportView): MenuEntry[] => [
    { id: 'remove-import', label: t('stats.remove'), danger: true, run: () => void actions.remove(entry) },
];

function rowElements(): HTMLElement[] {
    return [...(list.value?.querySelectorAll<HTMLElement>('[data-stat-row]') ?? [])];
}

function onListKeydown(event: KeyboardEvent): void {
    const rows = rowElements();
    const current = rows.indexOf(event.target as HTMLElement);
    if (current === -1) {
        return;
    }
    const next = rovingTarget(event.key, current, rows.length, 'vertical');
    if (next !== null) {
        event.preventDefault();
        focused.value = next;
        rows[next]?.focus();
    }
}

async function focusRow(): Promise<void> {
    const hash = route.hash.startsWith('#row-') ? route.hash.slice(1) : null;
    if (hash === null || view.value === null) {
        return;
    }
    await panelRendered();
    const row = document.getElementById(hash);
    if (row !== null) {
        row.scrollIntoView({ block: 'center' });
        row.focus({ preventScroll: true });
    }
}

watch(
    () => [route.hash, view.value !== null] as const,
    () => {
        void focusRow();
    },
    { immediate: true },
);

watch(
    () => statsImport.state.imported && view.value !== null,
    async (arrived) => {
        if (!arrived) {
            return;
        }
        statsImport.landed();
        await openTab(statsTabOf((view.value?.unmatched.length ?? 0) > 0 ? 'files' : undefined, shown.value));
        await panelRendered();
        const heading = firstHeading();
        heading?.closest('section')?.scrollIntoView({ block: 'start' });
        heading?.focus({ preventScroll: true });
    },
    { immediate: true },
);
</script>

<template>
    <div ref="root" :class="['stats', { 'stats--drop': drop.active.value }]" v-on="drop.on">
        <p class="stats__lede">{{ lede }}</p>
        <div v-if="connections.length > 0" class="stats__connections">
            <BaseButton size="compact" :disabled="!updatable" :loading="updating" @click="update">{{
                t('stats.connection.updateNow')
            }}</BaseButton>
            <StatsConnectionLine v-for="connection in connections" :key="connection.platform" :connection="connection" />
        </div>
        <EmptyState v-if="empty" :text="t('stats.empty')">
            <BaseButton variant="primary" @click="statsImport.choose()">{{ t('stats.import') }}</BaseButton>
        </EmptyState>
        <div v-if="view !== null" class="stats__head">
            <div v-if="!empty" class="stats__import">
                <BaseButton variant="primary" @click="statsImport.choose()">{{ t('stats.import') }}</BaseButton>
            </div>
            <StatsHowTo v-model:open="howTo" />
            <p v-if="!empty && coverageText !== ''" class="stats__coverage tnum">{{ coverageText }}</p>
        </div>

        <TabsRoot v-if="view !== null && !empty" v-model="tab" class="stats__views" activation-mode="manual" :unmount-on-hide="true">
            <StatsTabs :tabs="shown" :to-match="view.unmatchedCount" />
            <TabsContent v-if="view.all !== null" value="all" class="stats__panel" tabindex="-1">
                <section class="stats__section" aria-labelledby="stats-all">
                    <h3 id="stats-all" class="stats__heading" tabindex="-1">{{ t('stats.all.title') }}</h3>
                    <p class="stats__help">{{ t('stats.overview.recent') }}</p>
                    <AllTable :all="view.all" :today="today" />
                    <p class="stats__help">{{ t('stats.all.actionsHelp') }}</p>
                </section>

                <section v-if="view.all.months.length > 0" class="stats__section" aria-labelledby="stats-all-months">
                    <h3 id="stats-all-months" class="stats__heading" tabindex="-1">{{ t('stats.all.monthsTitle') }}</h3>
                    <p class="stats__help">{{ t('stats.all.monthsHelp') }}</p>
                    <div class="stats__charts">
                        <AllMonthChart :all="view.all" :today="today" />
                    </div>
                </section>
            </TabsContent>
            <TabsContent value="platforms" class="stats__panel" tabindex="-1">
                <section v-if="view.overview.social.length > 0" class="stats__section" aria-labelledby="stats-overview">
                    <h3 id="stats-overview" class="stats__heading" tabindex="-1">{{ t('stats.overview.title') }}</h3>
                    <p class="stats__help">{{ t('stats.overview.recent') }}</p>
                    <OverviewTables :overview="{ social: view.overview.social, spotify: null }" :today="today" />
                </section>

                <section v-if="view.progression.months.length > 0" class="stats__section" aria-labelledby="stats-progression">
                    <h3 id="stats-progression" class="stats__heading" tabindex="-1">{{ t('stats.progression.title') }}</h3>
                    <p class="stats__help">{{ t('stats.progression.monthsHelp') }}</p>
                    <div class="stats__charts">
                        <MonthChart v-for="chart in view.progression.months" :key="chart.source" :chart="chart" :today="today" />
                    </div>
                </section>
            </TabsContent>
            <TabsContent value="videos" class="stats__panel" tabindex="-1">
                <section v-if="view.bySeries.length > 0" class="stats__section" aria-labelledby="stats-by-series">
                    <h3 id="stats-by-series" class="stats__heading" tabindex="-1">{{ t('stats.bySeries.title') }}</h3>
                    <p class="stats__help">{{ t('stats.bySeries.help') }}</p>
                    <GroupTables
                        :tables="view.bySeries"
                        :title="t('stats.bySeries.title')"
                        :column="t('stats.col.series')"
                        :name-of="seriesName"
                        :today="today"
                    />
                </section>

                <section v-if="view.bySong.length > 0" class="stats__section" aria-labelledby="stats-by-song">
                    <h3 id="stats-by-song" class="stats__heading" tabindex="-1">{{ t('stats.bySong.title') }}</h3>
                    <GroupTables
                        :tables="view.bySong"
                        :title="t('stats.bySong.title')"
                        :column="t('stats.col.song')"
                        :name-of="songName"
                        :today="today"
                    />
                </section>

                <section v-if="view.byKind.length > 0" class="stats__section" aria-labelledby="stats-by-kind">
                    <h3 id="stats-by-kind" class="stats__heading" tabindex="-1">{{ t('stats.byKind.title') }}</h3>
                    <GroupTables
                        :tables="view.byKind"
                        :title="t('stats.byKind.title')"
                        :column="t('stats.col.kind')"
                        :name-of="kindName"
                        :today="today"
                    />
                </section>

                <section v-if="view.videos.length > 0" class="stats__section" aria-labelledby="stats-videos">
                    <h3 id="stats-videos" class="stats__heading" tabindex="-1">{{ t('stats.videosTable.title') }}</h3>
                    <VideosTable :videos="view.videos" :coverage="view.bySeries" :today="today" />
                </section>

                <p v-if="view.videos.length > 0" class="stats__help">{{ t('stats.engagementHelp') }}</p>
            </TabsContent>
            <TabsContent value="spotify" class="stats__panel" tabindex="-1">
                <section v-if="view.overview.spotify !== null" class="stats__section" aria-labelledby="stats-overview">
                    <h3 id="stats-overview" class="stats__heading" tabindex="-1">{{ t('stats.overview.title') }}</h3>
                    <OverviewTables :overview="{ social: [], spotify: view.overview.spotify }" :today="today" />
                </section>

                <section v-if="view.progression.spotify !== null" class="stats__section" aria-labelledby="stats-progression">
                    <h3 id="stats-progression" class="stats__heading" tabindex="-1">{{ t('stats.progression.title') }}</h3>
                    <DailyChart :spotify="view.progression.spotify" :today="today" />
                </section>

                <section v-if="view.spotifySongs.length > 0" class="stats__section" aria-labelledby="stats-spotify">
                    <h3 id="stats-spotify" class="stats__heading" tabindex="-1">{{ t('stats.spotifySongs.title') }}</h3>
                    <SpotifySongsTable :songs="view.spotifySongs" :inks="inks" />
                </section>
            </TabsContent>
            <TabsContent value="files" class="stats__panel" tabindex="-1">
                <section v-if="view.unmatched.length > 0" id="to-match" class="stats__section" aria-labelledby="stats-to-match">
                    <header class="stats__section-head">
                        <h3 id="stats-to-match" class="stats__heading" tabindex="-1">{{ t('stats.toMatch.title') }}</h3>
                        <BaseButton size="compact" variant="ghost" @click="actions.rematch()">{{ t('stats.matchAgain') }}</BaseButton>
                    </header>
                    <p class="stats__help">
                        {{ t('stats.toMatch.lede', { n: format.number(view.unmatchedCount) }, view.unmatchedCount) }}
                        <template v-if="view.unmatched.length < view.unmatchedCount">
                            {{ t('stats.toMatch.more', { n: format.number(view.unmatched.length) }) }}</template
                        >
                    </p>
                    <ul ref="list" class="stats__rows" role="list" @keydown="onListKeydown">
                        <StatRowItem
                            v-for="(row, index) in view.unmatched"
                            :key="row.id"
                            :row="row"
                            :today="today"
                            :focusable="index === focused"
                            @focused="focused = index"
                            @song="openSong(row)"
                            @post="openPost(row)"
                            @ignore="ignore(row)"
                        />
                    </ul>
                </section>

                <section v-if="posted.length > 0" class="stats__section" aria-labelledby="stats-posted">
                    <h3 id="stats-posted" class="stats__heading" tabindex="-1">{{ t('stats.postedNotTicked.title') }}</h3>
                    <ul class="stats__posted" role="list">
                        <li
                            v-for="entry in posted"
                            :key="entry.post.key"
                            class="stats__posted-row"
                            @contextmenu="
                                contextMenu.open($event, [
                                    {
                                        id: 'mark-done',
                                        label: t('stats.postedNotTicked.mark'),
                                        run: () => void postActions.setStatus(entry.post, 'done'),
                                    },
                                ])
                            "
                        >
                            <StatusCheck
                                :status="entry.post.status"
                                :label="text.postText(entry.post, today)"
                                @toggle="postActions.setStatus(entry.post, 'done')"
                            />
                            <span class="stats__posted-text">{{
                                t('stats.postedNotTicked.line', {
                                    post: text.postText(entry.post, today),
                                    platforms: format.list(entry.sources.map(text.sourceName)),
                                })
                            }}</span>
                            <BaseButton size="compact" @click="postActions.setStatus(entry.post, 'done')">{{
                                t('stats.postedNotTicked.mark')
                            }}</BaseButton>
                        </li>
                    </ul>
                </section>

                <section class="stats__section" aria-labelledby="stats-files">
                    <h3 id="stats-files" class="stats__heading" tabindex="-1">{{ t('stats.files.title') }}</h3>
                    <p v-if="view.ignoredCount + view.notVideoCount > 0" class="stats__folded tnum">{{ foldedLine }}</p>
                    <ul class="stats__files" role="list">
                        <li
                            v-for="entry in view.imports"
                            :key="entry.id"
                            class="stats__file"
                            @contextmenu="contextMenu.open($event, fileMenu(entry))"
                        >
                            <span class="stats__file-name">{{ fileName(entry) }}</span>
                            <span class="stats__file-line tnum">{{ fileLine(entry) }}</span>
                            <RowMenu :items="fileMenu(entry)" />
                        </li>
                    </ul>
                </section>
            </TabsContent>
        </TabsRoot>

        <p v-if="drop.active.value" class="stats__caption" aria-live="polite">
            <span>{{ t('stats.drop.caption', { n: drop.count.value }, drop.count.value) }}</span>
            <span class="stats__safe">{{ t('stats.drop.safe') }}</span>
        </p>
        <MatchSongDialog v-model:row="matchingSong" :songs="songs?.songs ?? []" :today="today" />
        <MatchPostDialog v-model:row="matchingPost" :today="today" />
    </div>
</template>

<style scoped>
.stats__connections {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
}

.stats {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-height: 100%;
}

.stats--drop::after {
    position: absolute;
    inset: 0 calc(-1 * var(--space-3));
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}

.stats__lede {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.stats__head {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.stats__import {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}

.stats__coverage {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.stats__views {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.stats__panel:not([hidden]) {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
}

.stats__section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
}

.stats__section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
}

.stats__heading {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.stats__help {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.stats__charts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-5) var(--space-7);
}

.stats__rows {
    display: flex;
    flex-direction: column;
    border-bottom: var(--rule) solid var(--color-rule);
}

.stats__folded {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.stats__posted,
.stats__files {
    display: flex;
    flex-direction: column;
}

.stats__posted-row {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.stats__posted-text {
    min-width: 0;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stats__file {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) 2rem;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.stats__file-name {
    min-width: 0;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stats__file-line {
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

@container main (max-width: 52rem) {
    .stats__file {
        grid-template-columns: minmax(0, 1fr) 2rem;
    }

    .stats__file-line {
        grid-row: 2;
    }
}

.stats__caption {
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

.stats__safe {
    color: var(--color-muted);
    font-weight: 400;
}
</style>
