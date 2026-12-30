<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { I18nT, useI18n } from 'vue-i18n';
import type { AgendaItemView, DayString, WorkStatus } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import ReleaseSleeve from '../releases/ReleaseSleeve.vue';
import AgendaWhen from './AgendaWhen.vue';
import PostClipLine from '../footage/PostClipLine.vue';
import { pickTargetOf } from '../../../domain/footage/pick';
import { dayOf, itemKey, type AgendaRowModel, type PostItem, type StageItem, type StepItem } from '../../../domain/agenda/rows';
import { daysBetween } from '../../../domain/dates/days';
import { automaticNote, gateCount } from '../../../domain/plan/gateNote';
import type { Ink } from '../../../domain/songs/ink';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { kindNameKey } from '../../../domain/publishing/kinds';
import { postSeriesTitle } from '../../../domain/series/list';
import PostSeriesTag from '../series/PostSeriesTag.vue';

const props = defineProps<{
    row: AgendaRowModel;
    today: DayString;
    ticked: ReadonlySet<string>;
    inks: ReadonlyMap<string, Ink>;
    covers: ReadonlyMap<string, string | null>;
    focusable: boolean;
}>();

const emit = defineEmits<{
    tick: [item: AgendaItemView];
    untick: [item: AgendaItemView];
    status: [item: AgendaItemView, status: WorkStatus];
    link: [item: StepItem];
    focused: [key: string];
}>();

const { t } = useI18n();
const router = useRouter();
const contextMenu = useContextMenu();
const publishingDialogs = usePublishingDialogs();
const footageDialogs = useFootageDialogs();

const isTicked = (item: AgendaItemView): boolean => props.ticked.has(itemKey(item));
const statusOf = (item: AgendaItemView): WorkStatus =>
    isTicked(item) ? 'done' : item.kind === 'step' ? item.status : item.kind === 'post' ? item.post.status : item.stageStatus;
const overdueOf = (item: AgendaItemView): boolean => item.kind !== 'post' && item.overdue && !isTicked(item);
const postTitle = (item: PostItem): string => item.post.title ?? postSeriesTitle(item.post) ?? t(kindNameKey(item.post.kind));
const postInk = (item: PostItem): Ink =>
    item.post.song === null ? { ink: 0, final: false } : (props.inks.get(item.post.song.id) ?? { ink: 0, final: false });
const postLink = (item: PostItem) => ({ path: '/publishing', hash: `#post-${encodeURIComponent(item.post.key)}` });
const videoLine = (item: StepItem): string | null => {
    const video = item.video;
    if (video === null) {
        return null;
    }
    const kind = t(`postKinds.${video.kind}.name`);
    return item.release.type === 'single' ? t('next.stepVideo', { kind }) : t('next.stepVideoSong', { kind, song: video.song.title });
};
const stepPost = (item: StepItem) =>
    item.video === null
        ? null
        : {
              key: `s:${item.id}`,
              day: item.deadline,
              kind: item.video.kind,
              song: item.video.song,
              clips: item.video.clips,
              clipNote: item.video.clipNote,
              stockLeft: item.video.stockLeft,
          };
const rowLabel = (row: AgendaRowModel): string =>
    row.kind === 'step'
        ? stepTitle(row.item)
        : row.kind === 'post'
          ? postTitle(row.item)
          : t('next.stageOf', { stage: stageTitle(row.item), song: row.item.song.title });
const stepTitle = (item: StepItem): string => item.title ?? t(`steps.${item.templateKey ?? ''}.title`);
const stageTitle = (item: StageItem): string => t(`stages.${item.stage}.title`);
const inkOf = (item: StageItem): Ink => props.inks.get(item.song.id) ?? { ink: 0, final: false };
const lateDescription = (item: AgendaItemView): string | null => {
    if (item.kind === 'post' || !item.overdue || isTicked(item)) {
        return null;
    }
    const days = Math.max(1, daysBetween(item.deadline, props.today));
    return t('common.daysLate', { n: days }, days);
};

const planLink = (item: StepItem) => ({ path: `/releases/${item.release.id}`, query: { tab: 'plan' }, hash: `#step-${item.id}` });

function toggle(item: AgendaItemView): void {
    if (isTicked(item)) {
        emit('untick', item);
    } else {
        emit('tick', item);
    }
}

function stepMenu(item: StepItem): MenuEntry[] {
    const status = statusOf(item);
    const closed = status === 'done' || status === 'skipped';
    const entries: MenuEntry[] = [
        {
            id: 'open-in-plan',
            label: t('next.openInPlan'),
            run: () => {
                void router.push(planLink(item));
            },
        },
    ];
    if (item.gate === null && status === 'todo') {
        entries.push({
            id: 'mark-in-progress',
            label: t('plan.menu.inProgress'),
            keys: 'P',
            run: () => {
                emit('status', item, 'in_progress');
            },
        });
    }
    entries.push(
        closed
            ? {
                  id: 'reopen',
                  label: t('plan.menu.reopen'),
                  keys: 'S',
                  run: () => {
                      emit('status', item, 'todo');
                  },
              }
            : {
                  id: 'skip',
                  label: t('plan.menu.skip'),
                  keys: 'S',
                  run: () => {
                      emit('status', item, 'skipped');
                  },
              },
        SEPARATOR,
        {
            id: 'link-files',
            label: t('plan.menu.link'),
            keys: 'L',
            run: () => {
                emit('link', item);
            },
        },
    );
    const post = stepPost(item);
    if (post !== null) {
        entries.push({
            id: 'pick-clip',
            label: t('footage.post.menuPick'),
            run: () => {
                footageDialogs.pick(pickTargetOf(post), post.day);
            },
        });
    }
    return entries;
}

function postMenu(item: PostItem): MenuEntry[] {
    const status = statusOf(item);
    const closed = status === 'done' || status === 'skipped';
    const entries: MenuEntry[] = [
        {
            id: 'edit-post',
            label: t('publishing.menu.edit'),
            keys: '↩',
            run: () => void router.push({ ...postLink(item), query: { edit: '1' } }),
        },
        closed
            ? {
                  id: 'reopen-post',
                  label: t('publishing.menu.reopen'),
                  keys: 'S',
                  run: () => {
                      emit('status', item, 'todo');
                  },
              }
            : {
                  id: 'skip-post',
                  label: t('publishing.menu.skip'),
                  keys: 'S',
                  run: () => {
                      emit('status', item, 'skipped');
                  },
              },
        {
            id: 'move-post',
            label: t('publishing.menu.move'),
            keys: 'M',
            run: () => {
                publishingDialogs.move(item.post);
            },
        },
    ];
    if (!closed) {
        entries.push({
            id: 'swap-post',
            label: t('publishing.menu.swap'),
            run: () => {
                publishingDialogs.swap(item.post);
            },
        });
    }
    if (!closed && item.post.clips.length === 0) {
        entries.push({
            id: 'replace-series',
            label: t('publishing.menu.replaceSeries'),
            run: () => {
                publishingDialogs.replaceSeries(item.post);
            },
        });
    }
    entries.push({
        id: 'pick-clip',
        label: t('footage.post.menuPick'),
        run: () => {
            footageDialogs.pick(pickTargetOf(item.post), item.post.day);
        },
    });
    const song = item.post.song;
    if (song !== null) {
        entries.push({ id: 'open-song', label: t('next.openSong'), run: () => void router.push(`/songs/${song.id}`) });
    }
    entries.push({ id: 'open-in-publishing', label: t('next.openInPublishing'), run: () => void router.push(postLink(item)) });
    return entries;
}

function stageMenu(item: StageItem): MenuEntry[] {
    const entries: MenuEntry[] = [{ id: 'open-song', label: t('next.openSong'), run: () => void router.push(`/songs/${item.song.id}`) }];
    if (statusOf(item) === 'todo') {
        entries.push({
            id: 'mark-in-progress',
            label: t('plan.menu.inProgress'),
            keys: 'P',
            run: () => {
                emit('status', item, 'in_progress');
            },
        });
    }
    return entries;
}

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    const item = props.row.item;
    const status = statusOf(item);
    const key = event.key.toLowerCase();
    if (item.kind === 'post') {
        if (key === ' ') {
            event.preventDefault();
            toggle(item);
        } else if (key === 'enter') {
            event.preventDefault();
            void router.push({ ...postLink(item), query: { edit: '1' } });
        } else if (key === 's') {
            emit('status', item, status === 'skipped' || status === 'done' ? 'todo' : 'skipped');
        } else if (key === 'm') {
            publishingDialogs.move(item.post);
        }
        return;
    }
    if (key === ' ') {
        event.preventDefault();
        if (item.kind === 'stage' || item.gate === null) {
            toggle(item);
        }
    } else if (key === 'enter') {
        event.preventDefault();
        void router.push(item.kind === 'step' ? planLink(item) : `/songs/${item.song.id}`);
    } else if (key === 'p' && status === 'todo' && (item.kind === 'stage' || item.gate === null)) {
        emit('status', item, 'in_progress');
    } else if (key === 's' && item.kind === 'step') {
        emit('status', item, status === 'skipped' || status === 'done' ? 'todo' : 'skipped');
    } else if (key === 'l' && item.kind === 'step') {
        emit('link', item);
    }
}

const menu = computed(() =>
    props.row.kind === 'step' ? stepMenu(props.row.item) : props.row.kind === 'post' ? postMenu(props.row.item) : stageMenu(props.row.item),
);
const stepClipPost = computed(() => (props.row.kind === 'step' ? stepPost(props.row.item) : null));
const count = computed(() => (props.row.kind === 'step' ? gateCount(props.row.item.gate) : null));
const automatic = computed(() => (props.row.kind === 'step' ? automaticNote(props.row.item.gate) : null));
</script>

<template>
    <li
        :class="['agenda-row', { 'agenda-row--done': isTicked(row.item), 'agenda-row--late': overdueOf(row.item) }]"
        @contextmenu="contextMenu.open($event, menu)"
    >
        <div
            class="agenda-row__line"
            data-agenda-row
            role="group"
            :tabindex="focusable ? 0 : -1"
            :aria-label="rowLabel(row)"
            @keydown="onKeydown"
            @focus="emit('focused', itemKey(row.item))"
        >
            <StatusCheck
                v-if="row.kind === 'step'"
                :status="statusOf(row.item)"
                :label="stepTitle(row.item)"
                :late="row.item.overdue && !isTicked(row.item)"
                :automatic="row.item.gate !== null"
                :description="automatic !== null ? t(automatic.key) : lateDescription(row.item)"
                @toggle="toggle(row.item)"
            />
            <StatusCheck
                v-else-if="row.kind === 'post'"
                :status="statusOf(row.item)"
                :label="postTitle(row.item)"
                @toggle="toggle(row.item)"
            />
            <StatusCheck
                v-else
                :status="statusOf(row.item)"
                :label="t('next.stageOf', { stage: stageTitle(row.item), song: row.item.song.title })"
                :late="row.item.overdue && !isTicked(row.item)"
                :description="lateDescription(row.item)"
                @toggle="toggle(row.item)"
            />
            <div class="agenda-row__body">
                <template v-if="row.kind === 'step'">
                    <RouterLink class="agenda-row__title" :to="planLink(row.item)">{{ stepTitle(row.item) }}</RouterLink>
                    <span class="agenda-row__sub">
                        <ReleaseSleeve size="xs" :cover-link-id="covers.get(row.item.release.id) ?? null" :title="row.item.release.title" />
                        <I18nT v-if="count !== null" keypath="next.gateLine" tag="span" class="agenda-row__release">
                            <template #release>
                                <RouterLink class="agenda-row__link" :to="`/releases/${row.item.release.id}`">{{
                                    row.item.release.title
                                }}</RouterLink>
                            </template>
                            <template #count>{{ t(count.key, count.params) }}</template>
                        </I18nT>
                        <RouterLink v-else class="agenda-row__link agenda-row__release" :to="`/releases/${row.item.release.id}`">
                            {{ row.item.release.title }}
                        </RouterLink>
                    </span>
                    <span v-if="videoLine(row.item) !== null" class="agenda-row__sub agenda-row__video">{{ videoLine(row.item) }}</span>
                    <PostClipLine v-if="stepClipPost !== null" :post="stepClipPost" />
                </template>
                <template v-else-if="row.kind === 'post'">
                    <RouterLink class="agenda-row__title" :to="{ ...postLink(row.item), query: { edit: '1' } }">{{
                        postTitle(row.item)
                    }}</RouterLink>
                    <span v-if="row.item.post.song !== null || row.item.post.series !== null" class="agenda-row__sub">
                        <span class="agenda-row__release">
                            <template v-if="row.item.post.song !== null"
                                ><RouterLink class="agenda-row__song agenda-row__song--meta" :to="`/songs/${row.item.post.song.id}`">
                                    <InkedTitle :ink="postInk(row.item).ink" :final="postInk(row.item).final">{{
                                        row.item.post.song.title
                                    }}</InkedTitle></RouterLink
                                >{{ row.item.post.moment === null ? '' : `, ${t(`publishing.moment.${row.item.post.moment}`)}` }}</template
                            ><template v-if="row.item.post.series !== null"
                                >{{ row.item.post.song === null ? '' : ' · '
                                }}<PostSeriesTag
                                    :series="row.item.post.series"
                                    :kind="row.item.post.title === null ? null : row.item.post.kind"
                            /></template>
                        </span>
                    </span>
                    <PostClipLine :post="row.item.post" />
                </template>
                <template v-else>
                    <RouterLink class="agenda-row__song" :to="`/songs/${row.item.song.id}`">
                        <InkedTitle :ink="inkOf(row.item).ink" :final="inkOf(row.item).final">{{ row.item.song.title }}</InkedTitle>
                    </RouterLink>
                    <span class="agenda-row__sub">
                        <I18nT keypath="next.stageFor" tag="span" class="agenda-row__release">
                            <template #stage>{{ stageTitle(row.item) }}</template>
                            <template #release>
                                <RouterLink class="agenda-row__link" :to="`/releases/${row.item.release.id}`">{{
                                    row.item.release.title
                                }}</RouterLink>
                            </template>
                        </I18nT>
                    </span>
                </template>
            </div>
            <AgendaWhen :day="dayOf(row.item)" :today="today" :overdue="overdueOf(row.item)" />
            <RowMenu :items="menu" />
        </div>
        <ul v-if="row.kind === 'step' && row.nested.length > 0" class="agenda-row__nested">
            <li
                v-for="stage in row.nested"
                :key="stage.id"
                :class="['agenda-row__stage', { 'agenda-row--done': isTicked(stage) }]"
                @contextmenu.stop="contextMenu.open($event, stageMenu(stage))"
            >
                <StatusCheck
                    :status="statusOf(stage)"
                    :label="t('next.stageOf', { stage: stageTitle(stage), song: stage.song.title })"
                    :late="stage.overdue && !isTicked(stage)"
                    :description="lateDescription(stage)"
                    @toggle="toggle(stage)"
                />
                <RouterLink class="agenda-row__song agenda-row__song--nested" :to="`/songs/${stage.song.id}`">
                    <InkedTitle :ink="inkOf(stage).ink" :final="inkOf(stage).final">{{ stage.song.title }}</InkedTitle>
                </RouterLink>
                <span class="agenda-row__stage-status">
                    {{ statusOf(stage) === 'in_progress' ? t('next.stageStarted', { stage: stageTitle(stage) }) : stageTitle(stage) }}
                </span>
            </li>
        </ul>
    </li>
</template>

<style scoped>
.agenda-row {
    border-top: var(--rule) solid var(--color-rule);
}

.agenda-row:first-child {
    border-top: none;
}

.agenda-row__line {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto 2rem;
    align-items: start;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
}

.agenda-row__line:hover {
    background: var(--color-hover);
}

.agenda-row__line:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.agenda-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    padding-top: 0.1875rem;
}

.agenda-row__title {
    align-self: flex-start;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-decoration: none;
}

.agenda-row__title:hover,
.agenda-row__link:hover,
.agenda-row__song:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.agenda-row__song {
    align-self: flex-start;
    overflow-wrap: anywhere;
    font-size: var(--text-ui);
    line-height: 1.4;
    text-decoration: none;
}

.agenda-row__sub {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.agenda-row__release {
    min-width: 0;
    overflow-wrap: anywhere;
}

.agenda-row__video {
    display: block;
    overflow-wrap: anywhere;
}

.agenda-row__song--meta {
    font-size: var(--text-meta);
}

.agenda-row__link {
    color: inherit;
    text-decoration: none;
}

.agenda-row :deep(.agenda-when) {
    padding-top: 0.1875rem;
}

.agenda-row__nested {
    margin: calc(-1 * var(--space-1)) 0 var(--space-2) 1.75rem;
    padding-left: var(--space-3);
}

.agenda-row__stage {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    min-height: 2rem;
}

.agenda-row__song--nested {
    align-self: center;
}

.agenda-row__stage-status {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
}

.agenda-row--done .agenda-row__title,
.agenda-row--done > .agenda-row__line .agenda-row__song,
.agenda-row__stage.agenda-row--done .agenda-row__song {
    color: var(--color-muted);
}

.agenda-row--done .agenda-row__song :deep(.ink) {
    color: var(--color-muted);
}
</style>
