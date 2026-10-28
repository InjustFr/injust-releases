<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { I18nT, useI18n } from 'vue-i18n';
import type { DayString, PostView, PromotionPhase, WorkStatus } from '../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import ReleaseSleeve from '../releases/ReleaseSleeve.vue';
import PostClipLine from '../footage/PostClipLine.vue';
import { pickTargetOf } from '../../footage/pick';
import { localToday, type Relative } from '../../dates/days';
import { postFootage, postRelease, postState, postTails, postWhen, type PostWhen } from '../../publishing/rows';
import type { Ink } from '../../songs/ink';
import { SEPARATOR, type MenuEntry } from '../../ui/menu';
import { useClipActions } from '../../composables/useClipActions';
import { useContextMenu } from '../../composables/useContextMenu';
import { useDayFormat } from '../../composables/useDayFormat';
import { useFootageDialogs } from '../../composables/useFootageDialogs';
import { usePostActions } from '../../composables/usePostActions';
import { usePublishingDialogs } from '../../composables/usePublishingDialogs';

const props = withDefaults(
    defineProps<{
        post: PostView;
        today: DayString;
        inks: ReadonlyMap<string, Ink>;
        covers: ReadonlyMap<string, string | null>;
        phase: PromotionPhase | null;
        focusable?: boolean;
        onReleaseDay?: boolean;
        hideSong?: boolean;
    }>(),
    { focusable: false, onReleaseDay: false, hideSong: false },
);

const emit = defineEmits<{ focused: [key: string] }>();

const { t } = useI18n();
const router = useRouter();
const format = useDayFormat();
const contextMenu = useContextMenu();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const footageDialogs = useFootageDialogs();
const clipActions = useClipActions();

const title = computed(() => actions.kindName(props.post));
const state = computed(() => postState(props.post));
const closed = computed(() => props.post.status === 'done' || props.post.status === 'skipped');
const release = computed(() => postRelease(props.post));
const tails = computed(() => postTails(props.post));
const song = computed(() => (props.hideSong ? null : props.post.song));
const footage = computed(() => postFootage(props.post));
const doneOn = computed(() => (props.post.completedAt === null ? null : localToday(new Date(props.post.completedAt))));
const when = computed(() => postWhen(props.post, props.today, doneOn.value, props.onReleaseDay));
const ink = computed<Ink>(() =>
    props.post.song === null ? { ink: 0, final: false } : (props.inks.get(props.post.song.id) ?? { ink: 0, final: false }),
);
const stepTitle = computed(() => {
    const step = props.post.step;
    return step === null ? '' : (props.post.title ?? t(`steps.${step.templateKey}.title`));
});
const planLink = computed(() => {
    const step = props.post.step;
    return step === null ? null : { path: `/releases/${step.releaseId}`, query: { tab: 'plan' }, hash: `#step-${step.id}` };
});

function relativeOf(relative: Relative): string {
    switch (relative.kind) {
        case 'today':
            return t('common.today');
        case 'tomorrow':
            return t('common.tomorrow');
        case 'yesterday':
            return t('common.yesterday');
        case 'late':
            return t('common.daysLate', { n: relative.days }, relative.days);
        case 'in':
            return t('common.inDays', { n: relative.days }, relative.days);
    }
}

function whenText(value: PostWhen): string {
    switch (value.kind) {
        case 'moment':
            return t(`publishing.moment.${value.moment}`);
        case 'missed':
            return t('publishing.missedRow');
        case 'published':
            return t('publishing.row.published', { day: format.value.day(value.day, props.today) });
        case 'late':
            return t('common.daysLate', { n: value.days }, value.days);
        case 'relative':
            return relativeOf(value.relative);
    }
}

const relativeText = computed(() => whenText(when.value));

const description = computed(() => {
    if (state.value === 'missed') {
        return t('publishing.missedRow');
    }
    return state.value === 'late' ? relativeText.value : null;
});

function setStatus(status: WorkStatus): void {
    void actions.setStatus(props.post, status);
}

function edit(): void {
    if (planLink.value !== null) {
        void router.push(planLink.value);
        return;
    }
    dialogs.edit(props.post, props.phase);
}

function openSong(): void {
    if (props.post.song !== null) {
        void router.push(`/songs/${props.post.song.id}`);
    }
}

const clipEntries = computed<MenuEntry[]>(() => {
    const post = props.post;
    const entries: MenuEntry[] = [
        {
            id: 'pick-clip',
            label: t('footage.post.menuPick'),
            run: () => {
                footageDialogs.pick(pickTargetOf(post), post.day);
            },
        },
    ];
    const only = post.clips.length === 1 ? post.clips[0] : undefined;
    if (only !== undefined) {
        entries.push({
            id: 'unpick-clip',
            label: t('footage.menu.unpickNamed', { name: only.name }),
            run: () => void clipActions.unpickLink(only.linkId, only.name, post.key),
        });
    }
    return entries;
});

const VIDEO_STEPS = {
    unshot: [{ id: 'mark-shot', label: 'publishing.menu.markShot', progress: 'shot' }],
    shot: [
        { id: 'mark-cut', label: 'publishing.menu.markCut', progress: 'cut' },
        { id: 'mark-unshot', label: 'publishing.menu.markUnshot', progress: 'unshot' },
    ],
    cut: [{ id: 'mark-uncut', label: 'publishing.menu.markUncut', progress: 'shot' }],
} as const;

const videoEntries = computed<MenuEntry[]>(() =>
    closed.value
        ? []
        : VIDEO_STEPS[props.post.progress].map((entry) => ({
              id: entry.id,
              label: t(entry.label),
              run: () => void actions.setProgress(props.post, entry.progress),
          })),
);

const menu = computed<MenuEntry[]>(() => {
    const post = props.post;
    const songEntries: MenuEntry[] = post.song === null ? [] : [SEPARATOR, { id: 'open-song', label: t('next.openSong'), run: openSong }];
    const progress: MenuEntry[] =
        post.status === 'todo'
            ? [
                  {
                      id: 'post-in-progress',
                      label: t('publishing.menu.inProgress'),
                      keys: 'P',
                      run: () => {
                          setStatus('in_progress');
                      },
                  },
              ]
            : [];
    if (post.step !== null) {
        return [
            { id: 'open-in-plan', label: t('publishing.menu.openInPlan'), keys: '↩', run: edit },
            ...progress,
            closed.value
                ? {
                      id: 'reopen',
                      label: t('plan.menu.reopen'),
                      keys: 'S',
                      run: () => {
                          setStatus('todo');
                      },
                  }
                : {
                      id: 'skip',
                      label: t('plan.menu.skip'),
                      keys: 'S',
                      run: () => {
                          setStatus('skipped');
                      },
                  },
            ...clipEntries.value,
            ...songEntries,
        ];
    }
    const entries: MenuEntry[] = [
        { id: 'edit-post', label: t('publishing.menu.edit'), keys: '↩', run: edit },
        ...progress,
        ...videoEntries.value,
        closed.value
            ? {
                  id: 'reopen-post',
                  label: t('publishing.menu.reopen'),
                  keys: 'S',
                  run: () => {
                      setStatus('todo');
                  },
              }
            : {
                  id: 'skip-post',
                  label: t('publishing.menu.skip'),
                  keys: 'S',
                  run: () => {
                      setStatus('skipped');
                  },
              },
        {
            id: 'move-post',
            label: t('publishing.menu.move'),
            keys: 'M',
            run: () => {
                dialogs.move(post);
            },
        },
    ];
    entries.push(...clipEntries.value);
    if (post.resettable) {
        entries.push({ id: 'back-to-plan', label: t('publishing.menu.reset'), run: () => void actions.reset(post) });
    }
    entries.push(...songEntries);
    if (post.deletable) {
        entries.push(SEPARATOR, {
            id: 'delete-post',
            label: t('publishing.menu.delete'),
            keys: '⌫',
            danger: true,
            run: () => void actions.remove(post),
        });
    }
    return entries;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    const post = props.post;
    const key = event.key.toLowerCase();
    if (key === ' ') {
        event.preventDefault();
        setStatus(post.status === 'done' ? 'todo' : 'done');
    } else if (key === 'enter' || (key === 'r' && post.step === null)) {
        event.preventDefault();
        edit();
    } else if (key === 'p' && post.status === 'todo') {
        setStatus('in_progress');
    } else if (key === 's') {
        setStatus(closed.value ? 'todo' : 'skipped');
    } else if (key === 'm' && post.step === null) {
        dialogs.move(post);
    } else if ((key === 'backspace' || key === 'delete') && post.deletable) {
        event.preventDefault();
        void actions.remove(post);
    }
}
</script>

<template>
    <li :class="['post-row', `post-row--${state}`]" :data-post-key="post.key" @contextmenu="contextMenu.open($event, menu)">
        <div
            class="post-row__line"
            data-post-row
            role="group"
            :tabindex="focusable ? 0 : -1"
            :aria-label="post.song === null ? title : `${title}, ${post.song.title}`"
            @keydown="onKeydown"
            @focus="emit('focused', post.key)"
        >
            <StatusCheck
                :status="post.status"
                :label="title"
                :late="state === 'late'"
                :description="description"
                @toggle="setStatus($event)"
            />
            <div class="post-row__body">
                <RouterLink v-if="planLink !== null" class="post-row__title" :to="planLink">{{ title }}</RouterLink>
                <button v-else type="button" class="post-row__title" tabindex="-1" @click="edit">{{ title }}</button>
                <p class="post-row__sub">
                    <RouterLink v-if="song !== null" class="post-row__song" :to="`/songs/${song.id}`">
                        <InkedTitle :ink="ink.ink" :final="ink.final">{{ song.title }}</InkedTitle></RouterLink
                    ><template v-if="release !== null"
                        >{{ song === null ? '' : ', '
                        }}<I18nT keypath="publishing.row.for" tag="span" class="post-row__for">
                            <template #release>
                                <ReleaseSleeve
                                    class="post-row__sleeve"
                                    size="xs"
                                    :cover-link-id="covers.get(release.id) ?? null"
                                    :title="release.title"
                                />
                                <RouterLink class="post-row__link" :to="`/releases/${release.id}`">{{ release.title }}</RouterLink>
                            </template>
                        </I18nT></template
                    ><template v-if="post.notes === null && tails.length > 0"
                        >{{ song !== null || release !== null ? '. ' : ''
                        }}<span v-for="(tail, index) in tails" :key="tail.key"
                            >{{ index > 0 ? ' ' : ''
                            }}{{
                                tail.key === 'publishing.row.step'
                                    ? t(tail.key, { step: stepTitle })
                                    : tail.key === 'publishing.row.movedFrom'
                                      ? t(tail.key, { day: format.day(tail.day, today) })
                                      : t(tail.key)
                            }}</span
                        ></template
                    ><template v-if="post.notes !== null"
                        >{{ song !== null || release !== null ? '. ' : '' }}<span class="post-row__notes">{{ post.notes }}</span></template
                    >
                </p>
                <p v-if="footage !== null" class="post-row__footage">{{ t(footage.key, { day: format.day(footage.day, today) }) }}</p>
                <p v-if="post.inReleaseWeekOf !== null && !closed" class="post-row__footage">
                    {{ t('publishing.row.inReleaseWeek', { release: post.inReleaseWeekOf.title }) }}
                </p>
                <p v-if="post.step === null && !closed && post.progress !== 'unshot'" class="post-row__footage" data-video-progress>
                    {{ t(`publishing.row.progress.${post.progress}`) }}
                </p>
                <PostClipLine :post="post" />
            </div>
            <span class="post-row__when tnum">
                <span v-if="when.kind !== 'moment'" class="post-row__day">{{ format.day(post.day, today) }}</span>
                <span :class="['post-row__relative', `post-row__relative--${when.kind}`]">{{ relativeText }}</span>
            </span>
            <RowMenu :items="menu" />
        </div>
    </li>
</template>

<style scoped>
.post-row {
    border-top: var(--rule) solid var(--color-rule);
}

.post-row:first-child {
    border-top: none;
}

.post-row__line {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto 2rem;
    align-items: start;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
}

.post-row__line:hover {
    background: var(--color-hover);
}

.post-row__line:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.post-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    padding-top: 0.1875rem;
}

.post-row__title {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
}

.post-row__title:hover,
.post-row__link:hover,
.post-row__song:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.post-row__sub {
    min-width: 0;
    color: var(--color-muted);
    overflow-wrap: anywhere;
    font: 400 var(--text-meta) / 1.5 var(--font-sleeve);
}

.post-row__song {
    font-size: var(--text-meta);
    text-decoration: none;
}

.post-row__for {
    display: inline;
}

.post-row__sub :deep(.post-row__sleeve) {
    display: inline-block;
    margin-right: var(--space-1);
    vertical-align: -0.125rem;
}

.post-row__link {
    color: inherit;
    text-decoration: none;
}

.post-row__notes {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.post-row__footage {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.post-row__when {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    padding-top: 0.1875rem;
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.post-row__relative {
    color: var(--color-muted);
}

.post-row__relative--late {
    color: var(--color-late);
    font-weight: 500;
}

.post-row__relative--moment {
    color: inherit;
    font-weight: 500;
}

.post-row--done .post-row__title,
.post-row--skipped .post-row__title,
.post-row--missed .post-row__title,
.post-row--done .post-row__day,
.post-row--skipped .post-row__day,
.post-row--missed .post-row__day {
    color: var(--color-muted);
}

.post-row--done .post-row__song :deep(.ink),
.post-row--skipped .post-row__song :deep(.ink),
.post-row--missed .post-row__song :deep(.ink) {
    color: var(--color-muted);
}

.post-row--skipped .post-row__title {
    text-decoration: line-through;
}
</style>
