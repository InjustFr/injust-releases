<script setup lang="ts">
import { computed } from 'vue';
import { Pin } from '@lucide/vue';
import { RouterLink } from 'vue-router';
import { I18nT, useI18n } from 'vue-i18n';
import type { DayString, FileLinkView, PlanStepView, WorkStatus } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import HintTip from '../ui/HintTip.vue';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import FileChip from '../files/FileChip.vue';
import MarkSingleMenu from '../release/MarkSingleMenu.vue';
import PostClipLine from '../footage/PostClipLine.vue';
import { addDays, daysBetween, localToday, relativeDay } from '../../../domain/dates/days';
import { automaticNote, clipCount, gateCount, reviewNotes, stepNotes, type StepNote } from '../../../domain/plan/gateNote';
import { pickTargetOf } from '../../../domain/footage/pick';
import { takesClips } from '../../../domain/footage/steps';
import { isClosedStatus } from '../../../domain/plan/weeks';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { useClipImport } from '../../../application/useClipImport';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { useDropTarget } from '../../composables/useDropTarget';
import { useFileActions } from '../../../application/useFileActions';
import { useLocate } from '../../../application/useLocate';
import { usePlayer } from '../../../application/usePlayer';
import { usePromotionReview } from '../../../application/usePromotionReview';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useReleasePage } from '../../../application/useReleasePage';
import { useStatText } from '../../../application/useStatText';
import { useToast } from '../../../application/useToast';

const props = withDefaults(
    defineProps<{
        step: PlanStepView;
        variant?: 'week' | 'phase' | 'compact';
        weekEnd?: DayString | null;
        focusable?: boolean;
    }>(),
    { variant: 'week', weekEnd: null, focusable: false },
);

const emit = defineEmits<{ focused: [] }>();

const { t } = useI18n();
const page = useReleasePage();
const format = useDayFormat();
const toast = useToast();
const contextMenu = useContextMenu();
const releaseDialogs = useReleaseDialogs();
const fileActions = useFileActions();
const player = usePlayer();
const locate = useLocate();
const review = usePromotionReview();
const statText = useStatText();
const clipImport = useClipImport();
const footageDialogs = useFootageDialogs();
const drop = useDropTarget((paths) => page.linkToStep(props.step, paths));

const release = computed(() => page.release.value);
const today = computed(() => page.today.value);
const title = computed(() => page.stepTitle(props.step));
const status = computed<WorkStatus>(() => props.step.status);
const gated = computed(() => props.step.gate !== null);
const closed = computed(() => isClosedStatus(status.value));

const notes = computed<StepNote[]>(() => {
    const current = release.value;
    return current === null
        ? []
        : [
              ...stepNotes(props.step, current, {
                  list: format.value.list,
                  dayYear: format.value.dayYear,
                  day: (day) => format.value.day(day, today.value),
                  stepTitle: (entry) => page.stepTitle(entry),
                  shootName: (key) => t(`plan.shoot.name.${key}`),
                  localDay: (instant) => localToday(new Date(instant)),
                  kindName: (kind) => t(`postKinds.${kind}.name`),
              }),
              ...reviewNotes(props.step, current, {
                  list: format.value.list,
                  day: (day) => format.value.day(day, today.value),
                  coverage: (source, day) => t('stats.coverage', { source: statText.sourceName(source), day }),
              }),
          ];
});
const count = computed(() => gateCount(props.step.gate));
const clips = computed(() => {
    const note = clipCount(props.step);
    return note === null ? null : t(note.key, note.params, note.count ?? 0);
});
const automatic = computed(() => automaticNote(props.step.gate));
const clipPost = computed(() => {
    const { video, deadline } = props.step;
    return video === null || deadline === null
        ? null
        : {
              key: `s:${props.step.id}`,
              day: deadline,
              kind: video.kind,
              song: video.song,
              clips: video.clips,
              clipNote: video.clipNote,
              stockLeft: video.stockLeft,
          };
});

const lateDays = computed(() =>
    props.step.overdue && props.step.deadline !== null ? Math.max(1, daysBetween(props.step.deadline, today.value)) : null,
);

const description = computed(() => {
    if (automatic.value !== null && !closed.value) {
        return t(automatic.value.key);
    }
    return lateDays.value === null ? null : t('common.daysLate', { n: lateDays.value }, lateDays.value);
});

const showDate = computed(
    () => props.step.deadline !== null && (props.variant !== 'week' || props.weekEnd === null || props.step.deadline !== props.weekEnd),
);

const doneDay = computed(() => (props.step.completedAt === null ? null : localToday(new Date(props.step.completedAt))));

const relative = computed<{ text: string; tone: 'late' | 'soon' | 'muted' } | null>(() => {
    const deadline = props.step.deadline;
    if (status.value === 'done' && doneDay.value !== null) {
        return { text: t('plan.doneOn', { day: format.value.day(doneDay.value, today.value) }), tone: 'muted' };
    }
    if (closed.value || deadline === null) {
        return null;
    }
    const value = relativeDay(deadline, today.value, props.step.overdue);
    switch (value.kind) {
        case 'late':
            return { text: t('common.daysLate', { n: value.days }, value.days), tone: 'late' };
        case 'today':
            return { text: t('common.today'), tone: 'soon' };
        case 'tomorrow':
            return { text: t('common.tomorrow'), tone: 'soon' };
        case 'yesterday':
            return { text: t('common.yesterday'), tone: 'muted' };
        case 'in':
            return props.variant === 'compact' ? { text: t('common.inDays', { n: value.days }, value.days), tone: 'muted' } : null;
    }
});

const pinnedTip = computed(() =>
    props.step.pinnedOn === null ? null : t('plan.pinnedTip', { day: format.value.day(props.step.pinnedOn, today.value) }),
);
const movedTip = computed(() => {
    const releaseOn = release.value?.releaseOn ?? null;
    const offset = props.step.templateOffsetDays;
    return releaseOn === null || offset === null
        ? null
        : t('plan.movedTip', { day: format.value.day(addDays(releaseOn, offset), today.value) });
});

function toggle(): void {
    if (gated.value) {
        return;
    }
    void page.setStepStatus(props.step, status.value === 'done' ? 'todo' : 'done');
}

function setStatus(next: WorkStatus): void {
    void page.setStepStatus(props.step, next);
}

function edit(): void {
    page.dialogs.editingStep = props.step.id;
}

const menu = computed<MenuEntry[]>(() => {
    const entries: MenuEntry[] = [{ id: 'edit-step', label: t('plan.menu.edit'), keys: '↩', run: edit }];
    if (!gated.value && status.value === 'todo') {
        entries.push({
            id: 'mark-in-progress',
            label: t('plan.menu.inProgress'),
            keys: 'P',
            run: () => {
                setStatus('in_progress');
            },
        });
    }
    entries.push(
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
        { id: 'link-files', label: t('plan.menu.link'), keys: 'L', run: () => void page.linkToStep(props.step) },
    );
    const post = clipPost.value;
    if (post !== null) {
        entries.push({
            id: 'pick-clip',
            label: t('footage.post.menuPick'),
            run: () => {
                footageDialogs.pick(pickTargetOf(post), post.day);
            },
        });
    }
    if (takesClips(props.step.templateKey)) {
        entries.push({
            id: 'import-clips',
            label: t('footage.menu.importClips'),
            run: () => {
                clipImport.onStep(props.step, release.value?.title ?? '');
            },
        });
    }
    if (release.value?.releaseOn !== null) {
        entries.push({
            id: 'move-step',
            label: t('plan.menu.move'),
            run: () => {
                page.dialogs.movingStep = props.step.id;
            },
        });
    }
    if (props.step.pinnedOn !== null) {
        entries.push({ id: 'unpin-step', label: t('plan.menu.unpin'), run: () => void page.unpinStep(props.step) });
    } else if (props.step.deadline !== null) {
        entries.push({ id: 'pin-step', label: t('plan.menu.pin'), run: () => void page.pinStep(props.step) });
    }
    if (props.step.deletable) {
        entries.push(SEPARATOR, {
            id: 'delete-step',
            label: t('plan.menu.delete'),
            keys: '⌫',
            danger: true,
            run: () => void page.deleteStep(props.step),
        });
    }
    return entries;
});

function noteAction(note: StepNote): void {
    const action = note.action;
    const current = release.value;
    if (action === null || current === null) {
        return;
    }
    if (action.kind === 'change_release_date') {
        releaseDialogs.reschedule(current);
    } else if (action.kind === 'review_songs') {
        review.open(current.id);
    } else if (action.kind === 'copy_isrc') {
        navigator.clipboard.writeText(action.isrc).then(
            () => {
                toast.success(t('plan.isrc.copied'));
            },
            (error: unknown) => {
                toast.failure(error, t('common.unexpected'));
            },
        );
    }
}

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === ' ') {
        event.preventDefault();
        toggle();
    } else if (key === 'Enter' || key === 'r') {
        event.preventDefault();
        edit();
    } else if (key === 'p' && !gated.value && status.value === 'todo') {
        setStatus('in_progress');
    } else if (key === 's') {
        setStatus(closed.value ? 'todo' : 'skipped');
    } else if (key === 'l') {
        void page.linkToStep(props.step);
    } else if ((key === 'Backspace' || key === 'Delete') && props.step.deletable) {
        event.preventDefault();
        void page.deleteStep(props.step);
    }
}

const fileContext = computed(() => ({ owner: title.value, cover: false }));
const fileHandlers = (file: FileLinkView) => ({
    locate: () => {
        locate.open(file, props.step.files);
    },
});

function pressChip(file: FileLinkView): void {
    if (file.missing) {
        locate.open(file, props.step.files);
    } else if (file.playable) {
        void player.toggle({ link: file, title: file.label ?? file.name });
    } else {
        fileActions.primary(file, fileContext.value, fileHandlers(file))?.run();
    }
}
</script>

<template>
    <div
        :id="`step-${step.id}`"
        :class="[
            'step-row',
            `step-row--${variant}`,
            `step-row--${status}`,
            {
                'step-row--late': step.overdue,
                'step-row--closed': closed,
                'step-row--drop': drop.active.value,
            },
        ]"
        data-plan-row
        role="group"
        :aria-label="title"
        :tabindex="focusable ? 0 : -1"
        @keydown="onKeydown"
        @focus="emit('focused')"
        @contextmenu="contextMenu.open($event, menu)"
        v-on="drop.on"
    >
        <StatusCheck :status="status" :label="title" :late="step.overdue" :automatic="gated" :description="description" @toggle="toggle" />
        <div class="step-row__body">
            <button type="button" class="step-row__title" tabindex="-1" @click="edit">{{ title }}</button>
            <p v-for="(note, index) in notes" :key="index" class="step-row__note">
                <I18nT v-if="note.action?.kind === 'open_release'" :keypath="note.key" tag="span">
                    <template #single>
                        <RouterLink class="step-row__link" :to="`/releases/${note.action.id}`">{{ note.params['single'] }}</RouterLink>
                    </template>
                    <template #dayYear>{{ note.params['dayYear'] }}</template>
                </I18nT>
                <span v-else>{{ note.count === null ? t(note.key, note.params) : t(note.key, note.params, note.count) }}</span>
                <BaseButton v-if="note.action?.kind === 'change_release_date'" size="compact" variant="ghost" @click="noteAction(note)">{{
                    t('release.changeReleaseDate')
                }}</BaseButton>
                <BaseButton v-else-if="note.action?.kind === 'copy_isrc'" size="compact" variant="ghost" @click="noteAction(note)">{{
                    t('common.copy')
                }}</BaseButton>
                <RouterLink v-else-if="note.action?.kind === 'open_song'" class="step-row__action" :to="`/songs/${note.action.id}`">{{
                    t('release.track.open')
                }}</RouterLink>
                <RouterLink
                    v-else-if="note.action?.kind === 'open_post'"
                    class="step-row__action"
                    :to="{ path: '/publishing', hash: `#post-${encodeURIComponent(note.action.key)}` }"
                    >{{ t('publishing.menu.openInPublishing') }}</RouterLink
                >
                <MarkSingleMenu v-else-if="note.action?.kind === 'mark_single'" />
                <BaseButton v-else-if="note.action?.kind === 'review_songs'" size="compact" @click="noteAction(note)">{{
                    t('stats.review.open')
                }}</BaseButton>
            </p>
            <p v-if="notes.length === 0 && step.notes !== null" class="step-row__note step-row__note--own">{{ step.notes }}</p>
            <p v-if="clips !== null" class="step-row__note step-row__note--clips">{{ clips }}</p>
            <PostClipLine v-if="clipPost !== null" :post="clipPost" />
            <div v-if="step.files.length > 0" class="step-row__files">
                <FileChip
                    v-for="file in step.files"
                    :key="file.id"
                    :file="file"
                    :label="file.label ?? file.name"
                    :playing="player.playing(file.id)"
                    @press="pressChip(file)"
                    @contextmenu.stop="contextMenu.open($event, fileActions.menu(file, fileContext, fileHandlers(file)))"
                />
            </div>
            <span v-if="drop.active.value" class="step-row__drop">
                {{ t('files.drop.step', { target: title }) }} <span class="step-row__safe">{{ t('files.drop.safe') }}</span>
            </span>
        </div>
        <div class="step-row__meta tnum">
            <span v-if="showDate && step.deadline !== null" class="step-row__date">{{ format.day(step.deadline, today) }}</span>
            <span v-if="relative !== null" :class="['step-row__relative', `step-row__relative--${relative.tone}`]">{{
                relative.text
            }}</span>
            <span v-if="count !== null" class="step-row__count">{{ t(count.key, count.params) }}</span>
            <span v-if="step.pinnedOn !== null || step.moved" class="step-row__flags">
                <HintTip v-if="pinnedTip !== null" :text="pinnedTip">
                    <Pin class="step-row__pin" :aria-label="t('plan.pinned')" />
                </HintTip>
                <HintTip v-else-if="step.moved && movedTip !== null" :text="movedTip">
                    <span class="step-row__moved">{{ t('plan.moved') }}</span>
                </HintTip>
                <span v-else-if="step.moved" class="step-row__moved">{{ t('plan.moved') }}</span>
            </span>
        </div>
        <RowMenu :items="menu" />
    </div>
</template>

<style scoped>
.step-row[data-target] {
    background: var(--color-selected);
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--focus-width));
}

.step-row {
    position: relative;
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto 2rem;
    align-items: start;
    gap: var(--space-1) var(--space-3);
    min-height: var(--row-min);
    padding: 0.375rem 0;
}

.step-row:hover {
    background: var(--color-hover);
}

.step-row:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.step-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    padding-top: 0.1875rem;
}

.step-row__title {
    align-self: flex-start;
    max-width: 100%;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
    overflow-wrap: anywhere;
}

.step-row__title:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.step-row--closed .step-row__title {
    color: var(--color-muted);
}

.step-row--skipped .step-row__title {
    text-decoration: line-through;
    text-decoration-color: var(--color-muted);
}

.step-row__note {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}

.step-row__note--clips {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.step-row__note--own {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.step-row__link,
.step-row__action {
    color: inherit;
}

.step-row__action {
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.step-row__files {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-1);
}

.step-row__drop {
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.step-row__safe {
    color: var(--color-muted);
    font-weight: 400;
}

.step-row--drop::after {
    position: absolute;
    inset: 0;
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}

.step-row__meta {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.0625rem;
    padding-top: 0.25rem;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.step-row__date {
    color: var(--color-ink);
}

.step-row__relative--late {
    color: var(--color-late);
    font-weight: 500;
}

.step-row__relative--soon {
    color: var(--color-ink);
    font-weight: 600;
}

.step-row__flags {
    display: inline-flex;
    gap: var(--space-1);
}

.step-row__pin {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--color-muted);
}

@container main (max-width: 52rem) {
    .step-row {
        grid-template-columns: 1.75rem minmax(0, 1fr) 2rem;
    }

    .step-row__meta {
        flex-direction: row;
        flex-wrap: wrap;
        grid-row: 2;
        grid-column: 2;
        gap: 0 var(--space-2);
        padding-top: 0;
        text-align: left;
    }

    .step-row :deep(.row-menu__anchor) {
        grid-row: 1 / span 2;
        grid-column: 3;
        align-self: start;
    }
}
</style>
