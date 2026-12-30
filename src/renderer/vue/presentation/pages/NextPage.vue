<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { AgendaItemView, NextView, ReleasesView, SongsView, WorkStatus } from '../../../../contract/views';
import CelebrationLayer from '../components/celebration/CelebrationLayer.vue';
import AgendaList, { type AgendaContext } from '../components/next/AgendaList.vue';
import StudioList from '../components/next/StudioList.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { nextLede, nextState, type NextLedePart } from '../../domain/agenda/nextLede';
import { agendaRows, dayOf, deadlinesOnly, itemKey, type StepItem } from '../../domain/agenda/rows';
import { ideaCount, studioSongs } from '../../domain/agenda/studio';
import { tickedEntry, withTicked, type TickedItem } from '../../domain/agenda/ticked';
import { sentenceCase } from '../../domain/dates/days';
import { groupByFriday } from '../../domain/agenda/weeks';
import { inkOf, type Ink } from '../../domain/songs/ink';
import { useApi } from '../../application/useApi';
import { useDayFormat } from '../../application/useDayFormat';
import { useImportWizard } from '../../application/useImportWizard';
import { useLinkFiles } from '../../application/useLinkFiles';
import { useReleaseDialogs } from '../../application/useReleaseDialogs';
import { useSongDialogs } from '../../application/useSongDialogs';
import { useToast } from '../../application/useToast';
import { kindNameKey } from '../../domain/publishing/kinds';
import { undoPostChange } from '../../domain/publishing/undo';
import { postSeriesTitle } from '../../domain/series/list';

type Bucket = 'overdue' | 'thisWeek' | 'nextWeek' | 'later';

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const releaseDialogs = useReleaseDialogs();
const songDialogs = useSongDialogs();
const linkFiles = useLinkFiles();
const importWizard = useImportWizard();

const loaded = ref<NextView | null>(null);
const view = computed(() => (loaded.value === null ? null : deadlinesOnly(loaded.value)));
const songs = ref<SongsView | null>(null);
const releases = ref<ReleasesView | null>(null);
const showLater = ref(false);
const activeRow = ref<string | null>(null);
const ticked = reactive(new Map<string, TickedItem & { bucket: Bucket; previous: WorkStatus }>());

const report = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

void api.load('show-next', {}, loaded, report).catch(() => undefined);
void api.load('list-songs', {}, songs).catch(() => undefined);
void api.load('list-releases', {}, releases).catch(() => undefined);

const today = computed(() => view.value?.today ?? '');
const anything = computed(() => (songs.value?.songs.length ?? 0) > 0 || (releases.value?.releases.length ?? 0) > 0);
const state = computed(() => (view.value === null ? null : nextState(view.value, anything.value)));
const tickedKeys = computed<ReadonlySet<string>>(() => new Set(ticked.keys()));

const inks = computed<ReadonlyMap<string, Ink>>(() => new Map((songs.value?.songs ?? []).map((song) => [song.id, inkOf(song)])));
const covers = computed<ReadonlyMap<string, string | null>>(
    () => new Map((releases.value?.releases ?? []).map((release) => [release.id, release.coverLinkId])),
);

const sourceOf = (bucket: Bucket): AgendaItemView[] =>
    bucket === 'thisWeek' || bucket === 'nextWeek' ? (loaded.value?.[bucket] ?? []) : (view.value?.[bucket] ?? []);

const listOf = (bucket: Bucket): AgendaItemView[] => {
    const current = sourceOf(bucket);
    return withTicked(
        current,
        [...ticked.values()].filter((entry) => entry.bucket === bucket),
    );
};

const lists = computed<Record<Bucket, AgendaItemView[]>>(() => ({
    overdue: listOf('overdue'),
    thisWeek: listOf('thisWeek'),
    nextWeek: listOf('nextWeek'),
    later: listOf('later'),
}));

const rows = computed(() => ({
    overdue: agendaRows(lists.value.overdue),
    thisWeek: agendaRows(lists.value.thisWeek),
    nextWeek: agendaRows(lists.value.nextWeek),
}));
const laterWeeks = computed(() => groupByFriday(lists.value.later, dayOf).map((week) => ({ ...week, rows: agendaRows(week.items) })));

const titleOf = (item: AgendaItemView): string =>
    item.kind === 'step'
        ? (item.title ?? t(`steps.${item.templateKey ?? ''}.title`))
        : item.kind === 'post'
          ? (item.post.title ?? postSeriesTitle(item.post) ?? t(kindNameKey(item.post.kind)))
          : t('next.stageOf', { stage: t(`stages.${item.stage}.title`), song: item.song.title });

const ledeText = (part: NextLedePart): string => {
    switch (part.key) {
        case 'next.lede.date':
            return t(part.key, { longDate: sentenceCase(format.value.longDate(part.day)) });
        case 'next.lede.late':
        case 'next.lede.due':
        case 'next.lede.dueOnly':
        case 'next.lede.videos':
            return t(part.key, { n: part.count }, part.count);
        case 'next.lede.quiet':
            return t(part.key, { step: titleOf(part.item), day: format.value.day(part.item.deadline, today.value) });
        default:
            return t(part.key);
    }
};

const lede = computed(() =>
    view.value === null
        ? null
        : nextLede(view.value, anything.value, loaded.value?.videosToday ?? 0)
              .map(ledeText)
              .join(' '),
);
const showWeeks = computed(
    () =>
        state.value === 'busy' ||
        [...(loaded.value?.thisWeek ?? []), ...(loaded.value?.nextWeek ?? [])].some((item) => item.kind === 'post'),
);

const quiet = computed(() => {
    const first = lists.value.later[0];
    if (first === undefined) {
        return null;
    }
    if (first.kind === 'post') {
        return null;
    }
    return t('next.quiet', { day: format.value.day(first.deadline, today.value), step: titleOf(first), release: first.release.title });
});

const studio = computed(() => studioSongs(view.value?.focusSongs ?? [], songs.value?.songs ?? []));
const ideas = computed(() => ideaCount(songs.value?.songs ?? []));

function bucketOf(item: AgendaItemView): Bucket | null {
    const key = itemKey(item);
    for (const bucket of ['overdue', 'thisWeek', 'nextWeek', 'later'] as const) {
        if (lists.value[bucket].some((candidate) => itemKey(candidate) === key)) {
            return bucket;
        }
    }
    return null;
}

const statusOf = (item: AgendaItemView): WorkStatus =>
    item.kind === 'step' ? item.status : item.kind === 'post' ? item.post.status : item.stageStatus;

async function setStatus(item: AgendaItemView, status: WorkStatus): Promise<void> {
    if (item.kind === 'post') {
        await api.change('set-post-status', { key: item.post.key, status });
    } else if (item.kind === 'step') {
        await api.change('set-step-status', { stepId: item.id, status });
    } else {
        await api.change('set-stage-status', { stageId: item.id, status });
    }
}

async function untick(item: AgendaItemView): Promise<void> {
    const entry = ticked.get(itemKey(item));
    if (entry === undefined) {
        return;
    }
    try {
        if (item.kind === 'post') {
            const command = undoPostChange(item.post);
            await api.change(command.channel, command.request);
        } else {
            await setStatus(item, entry.previous);
        }
        ticked.delete(itemKey(item));
    } catch (error) {
        report(error);
    }
}

async function tick(item: AgendaItemView): Promise<void> {
    const bucket = bucketOf(item);
    if (bucket === null) {
        return;
    }
    const entry = { ...tickedEntry(lists.value[bucket], item), bucket, previous: statusOf(item) };
    ticked.set(itemKey(item), entry);
    try {
        await setStatus(item, 'done');
        const message = item.kind === 'post' ? t('next.postTicked', { kind: titleOf(item) }) : t('next.ticked', { title: titleOf(item) });
        toast.success(message, { label: t('common.undo'), run: () => untick(item) });
    } catch (error) {
        ticked.delete(itemKey(item));
        report(error);
    }
}

async function changeStatus(item: AgendaItemView, status: WorkStatus): Promise<void> {
    try {
        await setStatus(item, status);
    } catch (error) {
        report(error);
    }
}

const rowKeys = computed(() =>
    [
        ...rows.value.overdue,
        ...rows.value.thisWeek,
        ...rows.value.nextWeek,
        ...(showLater.value ? laterWeeks.value.flatMap((week) => week.rows) : []),
    ].map((row) => itemKey(row.item)),
);

const context = computed<AgendaContext>(() => ({
    today: today.value,
    ticked: tickedKeys.value,
    inks: inks.value,
    covers: covers.value,
    focusKey: rowKeys.value.includes(activeRow.value ?? '') ? activeRow.value : (rowKeys.value[0] ?? null),
}));

function moveFocus(event: KeyboardEvent): void {
    const target = event.target;
    if (
        !(target instanceof HTMLElement) ||
        !target.hasAttribute('data-agenda-row') ||
        (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    ) {
        return;
    }
    const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const all = [...(container?.querySelectorAll<HTMLElement>('[data-agenda-row]') ?? [])];
    const next = all[all.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}

function link(item: StepItem): void {
    void linkFiles({ type: 'plan_step', id: item.id }, titleOf(item));
}

const listEvents = {
    tick: (item: AgendaItemView) => void tick(item),
    untick: (item: AgendaItemView) => void untick(item),
    status: (item: AgendaItemView, status: WorkStatus) => void changeStatus(item, status),
    link,
    focused: (key: string) => {
        activeRow.value = key;
    },
};
</script>

<template>
    <div class="next-page">
        <PageHeader :title="t('next.title')" :lede="lede">
            <template #actions>
                <BaseButton size="compact" @click="songDialogs.add()">{{ t('songs.addSong') }}</BaseButton>
            </template>
        </PageHeader>
        <ul v-if="(loaded?.pilotsDue.length ?? 0) > 0" class="next-page__pilots" role="list" :aria-label="t('next.pilots')">
            <li v-for="series in loaded?.pilotsDue ?? []" :key="series.id" class="next-page__pilot">
                <span>{{ t('next.pilotDue', { name: series.name }) }}</span>
                <BaseButton
                    size="compact"
                    :aria-label="t('next.openSeriesNamed', { name: series.name })"
                    @click="router.push({ path: '/publishing', query: { tab: 'series' }, hash: `#series-${series.id}` })"
                    >{{ t('next.openSeries') }}</BaseButton
                >
            </li>
        </ul>
        <EmptyState v-if="state === 'empty'" class="next-page__empty" :text="t('next.empty.firstRun')">
            <BaseButton variant="primary" @click="importWizard.open()">{{ t('songs.importFolders') }}</BaseButton>
            <BaseButton @click="releaseDialogs.create()">{{ t('nav.newRelease') }}</BaseButton>
        </EmptyState>
        <div v-else-if="view !== null" class="next-page__columns">
            <section class="next-page__steps" aria-labelledby="next-steps" @keydown="moveFocus">
                <h2 id="next-steps" class="next-page__heading">{{ t('next.steps') }}</h2>
                <template v-if="state === 'noDates'">
                    <p class="next-page__note">{{ t('next.empty.noDates') }}</p>
                    <BaseButton v-if="view.unscheduled.length === 0" class="next-page__cta" @click="releaseDialogs.create()">
                        {{ t('nav.newRelease') }}
                    </BaseButton>
                </template>
                <template v-else>
                    <template v-if="rows.overdue.length > 0">
                        <h3 class="next-page__group next-page__group--late">{{ t('next.late') }}</h3>
                        <AgendaList :rows="rows.overdue" :context="context" v-on="listEvents" />
                    </template>
                    <p class="next-page__today" role="separator" :aria-label="t('next.today', { day: format.day(today, today) })">
                        {{ t('next.today', { day: format.day(today, today) }) }}
                    </p>
                    <p v-if="state === 'quiet' && quiet !== null" class="next-page__note">{{ quiet }}</p>
                    <template v-if="showWeeks">
                        <section class="next-page__week" :aria-label="t('next.thisWeek', { day: format.day(view.weekEnd, today) })">
                            <h3 class="next-page__group">{{ t('next.thisWeek', { day: format.day(view.weekEnd, today) }) }}</h3>
                            <AgendaList v-if="rows.thisWeek.length > 0" :rows="rows.thisWeek" :context="context" v-on="listEvents" />
                            <p v-else class="next-page__nothing">{{ t('next.nothingDue') }}</p>
                        </section>
                        <section class="next-page__week" :aria-label="t('next.nextWeek', { day: format.day(view.nextWeekEnd, today) })">
                            <h3 class="next-page__group">{{ t('next.nextWeek', { day: format.day(view.nextWeekEnd, today) }) }}</h3>
                            <AgendaList v-if="rows.nextWeek.length > 0" :rows="rows.nextWeek" :context="context" v-on="listEvents" />
                            <p v-else class="next-page__nothing">{{ t('next.nothingDue') }}</p>
                        </section>
                    </template>
                    <template v-if="lists.later.length > 0">
                        <template v-if="showLater">
                            <section
                                v-for="week in laterWeeks"
                                :key="week.weekEnd"
                                class="next-page__week"
                                :aria-label="t('next.weekOf', { day: format.day(week.weekEnd, today) })"
                            >
                                <h3 class="next-page__group">{{ t('next.weekOf', { day: format.day(week.weekEnd, today) }) }}</h3>
                                <AgendaList :rows="week.rows" :context="context" v-on="listEvents" />
                            </section>
                        </template>
                        <BaseButton v-else class="next-page__more" @click="showLater = true">
                            {{ t('next.showMore', { n: lists.later.length, day: format.day(view.horizon, today) }) }}
                        </BaseButton>
                    </template>
                    <p v-if="view.beyondCount > 0" class="next-page__beyond">
                        {{ t('next.beyond', { n: view.beyondCount, day: format.day(view.horizon, today) }) }}
                    </p>
                </template>
                <ul v-if="view.unscheduled.length > 0" class="next-page__unscheduled" role="list">
                    <li v-for="release in view.unscheduled" :key="release.id" class="next-page__unscheduled-row">
                        <span class="next-page__unscheduled-text">{{ t('next.unscheduled', { title: release.title }) }}</span>
                        <BaseButton size="compact" @click="releaseDialogs.reschedule(release)">{{
                            t('release.setReleaseDate')
                        }}</BaseButton>
                    </li>
                </ul>
            </section>
            <section class="next-page__studio" aria-labelledby="next-studio">
                <h2 id="next-studio" class="next-page__heading">{{ t('next.studio') }}</h2>
                <StudioList :songs="studio" :ideas="ideas" :today="today" />
            </section>
        </div>
        <CelebrationLayer :celebration="view?.celebration ?? null" :today="today" />
    </div>
</template>

<style scoped>
.next-page {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.next-page__pilots {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: calc(-1 * var(--space-3));
}

.next-page__pilot {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-3);
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.next-page__columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-7);
}

.next-page__steps,
.next-page__studio {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.next-page__heading {
    margin-bottom: var(--space-4);
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.next-page__group {
    padding: var(--space-2) 0 var(--space-1);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.next-page__group--late {
    color: var(--color-late);
}

.next-page__today {
    margin-top: var(--space-2);
    padding: 0.375rem 0;
    border-top: var(--rule-today) solid var(--color-ink);
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
}

.next-page__week {
    padding-bottom: var(--space-2);
    border-bottom: var(--rule-friday) solid var(--color-ink);
}

.next-page__week + .next-page__week {
    margin-top: var(--space-3);
}

.next-page__nothing {
    padding: var(--space-2) 0;
    color: var(--color-muted);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.next-page__note {
    max-width: var(--measure);
    padding: var(--space-2) 0;
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.next-page__cta {
    align-self: flex-start;
    margin-top: var(--space-3);
}

.next-page__more {
    align-self: flex-start;
    margin-top: var(--space-4);
}

.next-page__beyond {
    margin-top: var(--space-3);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.next-page__unscheduled {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-5);
}

.next-page__unscheduled-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
}

.next-page__unscheduled-text {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

@container main (min-width: 60rem) {
    .next-page__columns {
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
        gap: 3rem;
    }
}
</style>
