<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowDown, ArrowUp, Search } from '@lucide/vue';
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ListedSongView, SongSummaryView, SongsView } from '../../../../contract/views';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import InkedTitle from '../components/ui/InkedTitle.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { daysBetween } from '../../domain/dates/days';
import { inkOf } from '../../domain/songs/ink';
import {
    SONG_FILTERS,
    filterSongs,
    nextSort,
    parseFilter,
    parseSort,
    songCounts,
    songNow,
    songOn,
    sortParam,
    sortSongs,
    VIEWS_SOURCES,
    type SongFilter,
    type SortColumn,
    type ViewsSource,
} from '../../domain/songs/list';
import {
    SONG_CLOSENESSES,
    SONG_TAKES,
    parseCloseness,
    parseTake,
    type ClosenessFilter,
    type TakeFilter,
} from '../../domain/songs/opinions';
import { isTyping, rovingTarget } from '../ui/roving';
import { SEPARATOR, type MenuEntry } from '../../domain/ui/menu';
import { useContextMenu } from '../../application/useContextMenu';
import { useDayFormat } from '../../application/useDayFormat';
import { onMenuCommand } from '../../application/useEvents';
import { useSession } from '../../application/useSession';
import { useSongActions } from '../../application/useSongActions';
import { useSongDialogs } from '../../application/useSongDialogs';
import { isFreshSong, useImportWizard } from '../../application/useImportWizard';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const format = useDayFormat();
const session = useSession();
const dialogs = useSongDialogs();
const contextMenu = useContextMenu();
const importWizard = useImportWizard();

const actions = useSongActions();
const view = ref<SongsView | null>(null);
actions.followSongs(view);

const search = ref<HTMLInputElement | null>(null);
const body = ref<HTMLElement | null>(null);
const active = ref(0);

const filter = computed<SongFilter>({
    get: () => parseFilter(route.query['state']),
    set: (value) => {
        const byViews = sort.value?.column === 'views' ? { sort: undefined } : {};
        const dropped = value === 'idea' ? {} : { take: undefined, close: undefined, ...byViews };
        void router.replace({ query: { ...route.query, ...dropped, state: value === 'all' ? undefined : value } });
    },
});

const query = computed<string>({
    get: () => (typeof route.query['q'] === 'string' ? route.query['q'] : ''),
    set: (value) => {
        void router.replace({ query: { ...route.query, q: value === '' ? undefined : value } });
    },
});

const takeFilter = computed<TakeFilter>({
    get: () => parseTake(route.query['take']),
    set: (value) => {
        void router.replace({ query: { ...route.query, take: value ?? undefined } });
    },
});

const closeFilter = computed<ClosenessFilter>({
    get: () => parseCloseness(route.query['close']),
    set: (value) => {
        void router.replace({ query: { ...route.query, close: value ?? undefined } });
    },
});

const takeOptions = computed(() => [
    { value: null, label: t('songs.filter.any') },
    ...SONG_TAKES.map((value) => ({ value, label: t(`songs.take.${value}`) })),
    { value: 'none' as const, label: t('songs.take.empty') },
]);
const closeOptions = computed(() => [
    { value: null, label: t('songs.filter.any') },
    ...SONG_CLOSENESSES.map((value) => ({ value, label: t(`songs.closeness.${value}`) })),
]);
const opinionFiltered = computed(() => filter.value === 'idea' && (takeFilter.value !== null || closeFilter.value !== null));

const sort = computed(() => {
    const parsed = parseSort(route.query['sort']);
    return parsed?.column === 'views' && filter.value !== 'idea' ? null : parsed;
});

const viewsSort = computed<ViewsSource | null>({
    get: () => (sort.value?.column === 'views' ? sort.value.source : null),
    set: (source) => {
        const value = source === null ? undefined : sortParam({ column: 'views', source });
        void router.replace({ query: { ...route.query, sort: value } });
    },
});
const viewsOptions = computed(() => [
    { value: null, label: t('songs.views.noSort') },
    ...VIEWS_SOURCES.map((value) => ({ value, label: t(`stats.source.${value}`) })),
]);

const collator = computed(() => new Intl.Collator(session.value?.language === 'fr' ? 'fr' : 'en', { numeric: true, sensitivity: 'base' }));

const songs = computed(() => view.value?.songs ?? []);
const today = computed(() => view.value?.today ?? '');
const counts = computed(() => songCounts(songs.value));
const shown = computed(() =>
    sortSongs(
        filterSongs(songs.value, filter.value, query.value, { take: takeFilter.value, close: closeFilter.value }),
        sort.value,
        collator.value,
    ),
);

watch(shown, async (list) => {
    active.value = Math.min(active.value, Math.max(0, list.length - 1));
    const focused = rows().find((row) => row === document.activeElement);
    if (focused === undefined) {
        return;
    }
    await nextTick();
    if (focused.isConnected && document.activeElement === document.body) {
        focused.focus();
    }
});

const lede = computed(() => {
    if (view.value === null || songs.value.length === 0) {
        return null;
    }
    const c = counts.value;
    return t(
        'songs.lede',
        {
            n: c.all,
            inProgress: t('songs.count.inProgress', { n: c.in_progress }),
            ideas: t('songs.count.ideas', { n: c.idea }, c.idea),
            finished: t('songs.count.finished', { n: c.finished }, c.finished),
        },
        c.all,
    );
});

const stageName = (stage: { key: string | null; title: string | null }): string => stage.title ?? t(`stages.${stage.key ?? ''}.title`);

function nowText(song: SongSummaryView): string {
    const now = songNow(song);
    switch (now.kind) {
        case 'stage':
            return stageName(now);
        case 'finishedFinal':
            return t('songs.now.finishedFinal');
        case 'finishedNoFinal':
            return t('songs.now.finishedNoFinal');
        case 'shelved':
            return t('songs.now.shelved');
        case 'none':
            return t('songs.now.noStages');
    }
}

function onText(song: SongSummaryView): string {
    const grouped = songOn(song.releases);
    if (grouped.releases.length > 0 && grouped.singles.length > 0) {
        return t('songs.onSingle', { parent: format.value.list(grouped.releases.map((release) => release.title)) });
    }
    return format.value.list(song.releases.map((release) => release.title));
}

const lateDays = (song: SongSummaryView): number | null =>
    song.neededBy?.overdue === true ? Math.max(1, daysBetween(song.neededBy.day, today.value)) : null;

function narrowLine(song: SongSummaryView): string {
    const stage = nowText(song);
    const progress = format.value.percent(song.progress);
    return song.neededBy === null
        ? t('songs.rowNarrowShort', { stage, progress })
        : t('songs.rowNarrow', { stage, progress, day: format.value.day(song.neededBy.day, today.value) });
}

function opinionsOf(song: SongSummaryView): { field: string; value: string }[] {
    return [
        ...(song.take === null ? [] : [{ field: t('songs.take.label'), value: t(`songs.take.${song.take}`) }]),
        ...(song.closeness === null ? [] : [{ field: t('songs.closeness.label'), value: t(`songs.closeness.${song.closeness}`) }]),
    ];
}

function viewsText(song: ListedSongView, separator: string): string {
    const figures = (song.videoViews ?? []).map(
        (figure) => `${t(`stats.source.${figure.source}`)}\u00a0${format.value.number(figure.views)}`,
    );
    return t('songs.views.line', { figures: figures.length === 0 ? '—' : figures.join(separator) });
}

function rowLabel(song: ListedSongView): string {
    const named = filter.value === 'idea' ? opinionsOf(song).map((opinion) => t('songs.menu.choice', opinion)) : [];
    if (filter.value === 'idea' && song.videoViews !== null) {
        named.push(song.videoViews.length === 0 ? t('songs.views.none') : viewsText(song, ', '));
    }
    return t('songs.rowAria', { title: song.title, line: [narrowLine(song), ...named].join(', ') });
}

const COLUMNS: readonly { key: SortColumn | 'stage' | 'on'; label: string; sortable: boolean; numeric: boolean }[] = [
    { key: 'title', label: 'songs.col.title', sortable: true, numeric: false },
    { key: 'stage', label: 'songs.col.stage', sortable: false, numeric: false },
    { key: 'progress', label: 'songs.col.progress', sortable: true, numeric: true },
    { key: 'on', label: 'songs.col.on', sortable: false, numeric: false },
    { key: 'neededBy', label: 'songs.col.neededBy', sortable: true, numeric: false },
];

function ariaSort(column: string): 'ascending' | 'descending' | undefined {
    return sort.value !== null && sort.value.column !== 'views' && sort.value.column === column ? sort.value.direction : undefined;
}

function sortBy(column: SortColumn): void {
    void router.replace({ query: { ...route.query, sort: sortParam(nextSort(sort.value, column)) } });
}

function open(song: SongSummaryView): void {
    void router.push(`/songs/${song.id}`);
}

function onRowClick(event: MouseEvent, song: SongSummaryView): void {
    if (event.target instanceof Element && event.target.closest('a') !== null) {
        return;
    }
    open(song);
}

function rows(): HTMLElement[] {
    return [...(body.value?.querySelectorAll<HTMLElement>('[data-song-row]') ?? [])];
}

function onBodyKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.metaKey || event.ctrlKey) {
        return;
    }
    const list = rows();
    const index = list.indexOf(event.target as HTMLElement);
    if (index === -1) {
        return;
    }
    if (event.key === 'Enter') {
        event.preventDefault();
        const song = shown.value[index];
        if (song !== undefined) {
            open(song);
        }
        return;
    }
    const next = rovingTarget(event.key, index, list.length, 'vertical');
    if (next !== null) {
        event.preventDefault();
        active.value = next;
        list[next]?.focus();
    }
}

async function menuOf(song: SongSummaryView): Promise<MenuEntry[]> {
    const folder = await actions.folderOf(song.id);
    const entries: MenuEntry[] = [
        {
            id: 'open-song',
            label: t('songs.menu.open'),
            keys: '↩',
            run: () => {
                open(song);
            },
        },
        {
            id: 'add-to-release',
            label: t('songs.menu.addToRelease'),
            run: () => {
                dialogs.addToRelease(song);
            },
        },
        ...actions.singleMenu(song),
    ];
    if (folder !== null) {
        const linkId = folder;
        entries.push({ id: 'show-folder', label: t('songs.menu.showFolder'), run: () => void actions.showFolder(linkId) });
    }
    entries.push(
        SEPARATOR,
        ...actions.opinionMenu(song),
        SEPARATOR,
        song.state === 'shelved'
            ? { id: 'unshelve-song', label: t('songs.menu.unshelve'), run: () => void actions.unshelve(song) }
            : { id: 'shelve-song', label: t('songs.menu.shelve'), run: () => void actions.shelve(song) },
        SEPARATOR,
        { id: 'delete-song', label: t('songs.menu.delete'), danger: true, run: () => void actions.remove(song, false) },
    );
    return entries;
}

async function onContextMenu(event: MouseEvent, song: SongSummaryView, index: number): Promise<void> {
    event.preventDefault();
    active.value = index;
    await contextMenu.show(await menuOf(song));
}

async function focusSearch(): Promise<void> {
    await nextTick();
    search.value?.focus();
    search.value?.select();
}

function onKeydown(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) {
        return;
    }
    if (event.key === '/') {
        event.preventDefault();
        void focusSearch();
    } else if (event.key === 'n') {
        event.preventDefault();
        dialogs.add();
    }
}

function onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        active.value = 0;
        rows()[0]?.focus();
    } else if (event.key === 'Escape' && query.value !== '') {
        event.preventDefault();
        query.value = '';
    }
}

function setFilter(value: unknown): void {
    if (typeof value === 'string' && value !== '') {
        filter.value = parseFilter(value);
    }
}

const stopFind = onMenuCommand('find', () => {
    void focusSearch();
});

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    stopFind();
});
</script>

<template>
    <div class="songs-page">
        <PageHeader :title="t('songs.title')" :lede="lede">
            <template #actions>
                <BaseButton size="compact" @click="importWizard.open()">{{ t('songs.importFolders') }}</BaseButton>
                <BaseButton size="compact" :variant="songs.length === 0 ? 'secondary' : 'primary'" @click="dialogs.add()">{{
                    t('songs.addSong')
                }}</BaseButton>
            </template>
        </PageHeader>

        <EmptyState v-if="view !== null && songs.length === 0" class="songs-page__empty" :text="t('songs.empty')">
            <BaseButton variant="primary" @click="importWizard.open()">{{ t('songs.importFolders') }}</BaseButton>
            <BaseButton @click="dialogs.add()">{{ t('songs.addSong') }}</BaseButton>
        </EmptyState>

        <template v-else-if="view !== null">
            <div class="songs-page__tools">
                <div class="songs-page__filter-scroll">
                    <ToggleGroupRoot
                        :model-value="filter"
                        type="single"
                        class="songs-page__filter"
                        :aria-label="t('songs.filter.label')"
                        @update:model-value="setFilter"
                    >
                        <ToggleGroupItem v-for="value in SONG_FILTERS" :key="value" :value="value" class="songs-page__segment">{{
                            t(`songs.filter.${value}`, { n: counts[value] })
                        }}</ToggleGroupItem>
                    </ToggleGroupRoot>
                </div>
                <label class="songs-page__search">
                    <Search class="songs-page__search-icon" aria-hidden="true" />
                    <input
                        ref="search"
                        v-model="query"
                        type="search"
                        class="songs-page__search-input"
                        :placeholder="t('songs.search')"
                        :aria-label="t('songs.search')"
                        autocomplete="off"
                        spellcheck="false"
                        @keydown="onSearchKeydown"
                    />
                </label>
            </div>

            <div v-if="filter === 'idea'" class="songs-page__opinions">
                <div class="songs-page__opinion">
                    <span aria-hidden="true">{{ t('songs.take.label') }}</span>
                    <BaseSelect v-model="takeFilter" :options="takeOptions" :label="t('songs.take.label')" />
                </div>
                <div class="songs-page__opinion">
                    <span aria-hidden="true">{{ t('songs.closeness.label') }}</span>
                    <BaseSelect v-model="closeFilter" :options="closeOptions" :label="t('songs.closeness.label')" />
                </div>
                <div class="songs-page__opinion">
                    <span aria-hidden="true">{{ t('songs.views.sort') }}</span>
                    <BaseSelect v-model="viewsSort" :options="viewsOptions" :label="t('songs.views.sort')" />
                </div>
                <BaseButton v-if="counts.idea > 0" class="songs-page__review" size="compact" @click="router.push('/songs/review')">{{
                    t('songs.review.open')
                }}</BaseButton>
            </div>

            <p v-if="shown.length === 0 && opinionFiltered" class="songs-page__none">{{ t('songs.noIdeaMatch') }}</p>
            <p v-else-if="shown.length === 0 && query.trim() !== ''" class="songs-page__no-match">
                <span>{{ t('songs.noMatch', { q: query.trim() }) }}</span>
                <BaseButton size="compact" @click="dialogs.add(query.trim())">{{ t('songs.addNamed', { q: query.trim() }) }}</BaseButton>
            </p>
            <p v-else-if="shown.length === 0" class="songs-page__none">{{ t('songs.noneInFilter') }}</p>

            <table v-else class="song-table" :aria-label="t('songs.title')">
                <thead class="song-table__head">
                    <tr>
                        <th
                            v-for="column in COLUMNS"
                            :key="column.key"
                            scope="col"
                            :class="['song-table__heading', `song-table__heading--${column.key}`, { 'song-table__num': column.numeric }]"
                            :aria-sort="column.sortable ? ariaSort(column.key) : undefined"
                        >
                            <button
                                v-if="column.sortable"
                                type="button"
                                class="song-table__sort"
                                :title="t('songs.sortBy', { column: t(column.label) })"
                                @click="sortBy(column.key as SortColumn)"
                            >
                                <span>{{ t(column.label) }}</span>
                                <ArrowUp v-if="ariaSort(column.key) === 'ascending'" class="song-table__arrow" aria-hidden="true" />
                                <ArrowDown v-else-if="ariaSort(column.key) === 'descending'" class="song-table__arrow" aria-hidden="true" />
                            </button>
                            <span v-else>{{ t(column.label) }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody ref="body" @keydown="onBodyKeydown">
                    <tr
                        v-for="(song, index) in shown"
                        :key="song.id"
                        :class="['song-table__row', `song-table__row--${song.state}`]"
                        data-song-row
                        :tabindex="index === active ? 0 : -1"
                        :aria-label="rowLabel(song)"
                        @click="onRowClick($event, song)"
                        @focus="active = index"
                        @contextmenu="onContextMenu($event, song, index)"
                    >
                        <td class="song-table__title">
                            <RouterLink class="song-table__link" :to="`/songs/${song.id}`" tabindex="-1">
                                <InkedTitle size="text" :ink="inkOf(song).ink" :final="inkOf(song).final">{{ song.title }}</InkedTitle>
                            </RouterLink>
                            <span v-if="isFreshSong(song.id)" class="song-table__new">{{ t('ui.tagNew') }}</span>
                            <span class="song-table__line">{{ narrowLine(song) }}</span>
                            <template v-if="filter === 'idea'">
                                <span v-if="opinionsOf(song).length > 0" class="song-table__opinion">{{
                                    opinionsOf(song)
                                        .map((opinion) => opinion.value)
                                        .join(' · ')
                                }}</span>
                                <span v-if="song.videoViews !== null" class="song-table__views tnum">{{ viewsText(song, ' · ') }}</span>
                                <span v-if="song.notesStart" class="song-table__notes">{{ song.notesStart }}</span>
                            </template>
                        </td>
                        <td class="song-table__stage">{{ nowText(song) }}</td>
                        <td class="song-table__num song-table__progress tnum">{{ format.percent(song.progress) }}</td>
                        <td class="song-table__on">{{ onText(song) }}</td>
                        <td class="song-table__needed tnum">
                            <template v-if="song.neededBy !== null">
                                <span :class="{ 'song-table__late': lateDays(song) !== null }">{{
                                    format.day(song.neededBy.day, today)
                                }}</span>
                                <span v-if="lateDays(song) !== null" class="song-table__late song-table__late-days">{{
                                    t('common.daysLate', { n: lateDays(song) ?? 0 }, lateDays(song) ?? 0)
                                }}</span>
                            </template>
                        </td>
                    </tr>
                </tbody>
            </table>
        </template>
    </div>
</template>

<style scoped>
.songs-page {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.songs-page__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.songs-page__filter-scroll {
    max-width: 100%;
    overflow-x: auto;
}

.songs-page__filter {
    display: inline-flex;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
}

.songs-page__segment {
    height: calc(var(--control-height) - 0.375rem);
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc(var(--radius-control) - 0.125rem);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.songs-page__segment:hover {
    background: var(--color-hover);
}

.songs-page__segment[data-state='on'] {
    background: var(--color-selected);
    font-weight: 600;
}

.songs-page__search {
    position: relative;
    display: flex;
    align-items: center;
    width: min(18rem, 100%);
}

.songs-page__search-icon {
    position: absolute;
    left: var(--space-3);
    width: 1rem;
    height: 1rem;
    color: var(--color-muted);
    pointer-events: none;
}

.songs-page__search-input {
    width: 100%;
    height: var(--control-height);
    padding: 0 var(--space-3) 0 calc(var(--space-3) + 1.5rem);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.songs-page__search-input::placeholder {
    color: var(--color-muted);
}

.songs-page__opinions {
    display: grid;
    grid-template-columns: max-content max-content;
    align-items: center;
    gap: var(--space-2);
}

.songs-page__opinion {
    display: contents;
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.songs-page__review {
    grid-column: 1 / -1;
    justify-self: start;
}

@container main (min-width: 80rem) {
    .songs-page__opinions {
        display: flex;
        gap: var(--space-5);
    }

    .songs-page__opinion {
        display: flex;
        align-items: center;
        gap: var(--space-2);
    }
}

.songs-page__no-match,
.songs-page__none {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-3);
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.songs-page__none {
    color: var(--color-muted);
}

.song-table {
    width: 100%;
    border-collapse: collapse;
}

.song-table__heading {
    padding: 0 var(--space-3) var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule-strong);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: left;
    white-space: nowrap;
}

.song-table__heading:last-child {
    padding-right: 0;
}

.song-table__sort {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
}

.song-table__sort:hover,
.song-table__heading[aria-sort] .song-table__sort {
    color: var(--color-ink);
}

.song-table__arrow {
    width: 0.875rem;
    height: 0.875rem;
}

.song-table__row {
    cursor: default;
}

.song-table__row:hover {
    background: var(--color-hover);
}

.song-table__row:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.song-table__row:focus {
    background: var(--color-selected);
}

.song-table__row > td {
    padding: var(--space-2) var(--space-3) var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    vertical-align: top;
}

.song-table__row > td:last-child {
    padding-right: 0;
}

.song-table__title {
    width: 34%;
    overflow-wrap: anywhere;
}

.song-table__link {
    color: inherit;
    text-decoration: none;
}

.song-table__new {
    display: inline-flex;
    align-items: center;
    height: 1.25rem;
    margin-left: var(--space-2);
    padding: 0 0.375rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-tag);
    font: 500 var(--text-small) / 1 var(--font-sleeve);
    vertical-align: middle;
}

.song-table__line {
    display: none;
}

.song-table__opinion,
.song-table__views,
.song-table__notes {
    display: block;
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.song-table__notes {
    contain: inline-size;
    overflow: hidden;
    color: var(--color-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.song-table__stage,
.song-table__on {
    overflow-wrap: anywhere;
}

.song-table__row > td.song-table__on,
.song-table__heading--on {
    padding-left: var(--space-5);
}

.song-table__row--idea .song-table__stage,
.song-table__row--shelved .song-table__stage {
    color: var(--color-muted);
}

.song-table__num {
    text-align: right;
}

.song-table__needed {
    white-space: nowrap;
}

.song-table__late {
    color: var(--color-late);
    font-weight: 500;
}

.song-table__late-days {
    display: block;
    font-size: var(--text-meta);
}

@container main (max-width: 52rem) {
    .song-table__head {
        display: none;
    }

    .song-table__row > td:not(.song-table__title) {
        display: none;
    }

    .song-table__title {
        width: auto;
    }

    .song-table__link {
        display: block;
    }

    .song-table__line {
        display: block;
        color: var(--color-muted);
        font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    }

    .songs-page__search {
        width: 100%;
    }
}
</style>
