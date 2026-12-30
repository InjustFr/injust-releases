<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { GripVertical, Lock } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { StageView, WorkStatus } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import KeeperEllipse from '../ui/KeeperEllipse.vue';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import {
    MASTERING,
    MIXING,
    masterSummary,
    stageMeta,
    stageStatusAfterSkip,
    stageStatusAfterSpace,
    type Needed,
} from '../../../domain/songs/stages';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useDropTarget } from '../../composables/useDropTarget';
import { useSongPage } from '../../../application/useSongPage';
import { STAGE_TITLE_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ stage: StageView; index: number; current: boolean; focusable: boolean }>();

const emit = defineEmits<{ focused: []; move: [delta: -1 | 1] }>();

const { t } = useI18n();
const page = useSongPage();
const format = useDayFormat();
const contextMenu = useContextMenu();

const mastering = computed(() => props.stage.key === MASTERING);
const gated = computed(() => props.stage.key === MASTERING || props.stage.key === MIXING);
const title = computed(() => page.stageTitle(props.stage));
const today = computed(() => page.today.value);
const meta = computed(() => stageMeta(props.stage, props.current ? props.stage.id : null, today.value));
const masters = computed(() => {
    const song = page.song.value;
    return mastering.value && song !== null ? masterSummary(song.masters, song.finalMasterId) : null;
});
const lock = computed(() => props.stage.locked);
const closed = computed(() => props.stage.status === 'done' || props.stage.status === 'skipped');
const error = computed(() => page.stageErrors.get(props.stage.id) ?? null);
const late = computed(() => !closed.value && props.stage.neededBy?.overdue === true);
const needed = computed<Needed | null>(() => {
    const value = meta.value;
    if (!gated.value || closed.value) {
        return null;
    }
    return value.kind === 'now' || value.kind === 'needed' ? value.needed : null;
});
const neededText = computed(() => {
    const value = needed.value;
    if (value === null) {
        return null;
    }
    const day = format.value.day(value.day, today.value);
    return value.late === null
        ? t('song.stage.needed', { day, release: value.release })
        : t('song.stage.neededLate', { day, release: value.release, late: t('common.daysLate', { n: value.late }, value.late) });
});
const description = computed(() => {
    if (lock.value === 'lyrics_before_melody') {
        return t('song.stage.lockedStart');
    }
    if (lock.value === 'lyrics_done_before_melody') {
        return t('song.stage.lockedDone');
    }
    return needed.value?.late == null ? null : t('common.daysLate', { n: needed.value.late }, needed.value.late);
});
const fileCount = computed(() => props.stage.files.length);
const hasDetails = computed(() => meta.value.kind === 'locked' || neededText.value !== null || masters.value !== null);
const filtered = computed(() => page.stageFilter.value === props.stage.id);

const draft = ref(title.value);
const input = ref<HTMLInputElement | null>(null);
const inline = computed(() => page.editing.value || page.renaming.value === props.stage.id);

watch(title, (value) => {
    if (document.activeElement !== input.value) {
        draft.value = value;
    }
});

watch(
    () => page.renaming.value,
    async (id) => {
        if (id === props.stage.id) {
            draft.value = title.value;
            await nextTick();
            input.value?.focus();
            input.value?.select();
        }
    },
);

const drop = useDropTarget((paths) => (mastering.value ? page.linkMasters(paths) : page.linkToStage(props.stage, paths)));

function setStatus(status: WorkStatus): void {
    void page.setStageStatus(props.stage, status);
}

function toggle(): void {
    if (lock.value === null) {
        setStatus(stageStatusAfterSpace(props.stage));
    }
}

function startRename(): void {
    page.renaming.value = props.stage.id;
}

async function saveRename(): Promise<void> {
    const value = draft.value;
    if (page.renaming.value === props.stage.id) {
        page.renaming.value = null;
    }
    const saved = await page.renameStage(props.stage, value);
    if (!saved || (value.trim() === '' && props.stage.key === null)) {
        draft.value = title.value;
    }
}

function cancelRename(): void {
    draft.value = title.value;
    page.renaming.value = null;
}

async function onInputKeydown(event: KeyboardEvent): Promise<void> {
    if (event.key === 'Enter') {
        event.preventDefault();
        const row = input.value?.closest<HTMLElement>('[data-stage-row]');
        await saveRename();
        if (!page.editing.value) {
            row?.focus();
        }
    } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const row = input.value?.closest<HTMLElement>('[data-stage-row]');
        cancelRename();
        row?.focus();
    }
}

function onBlur(): void {
    if (page.editing.value || page.renaming.value === props.stage.id) {
        void saveRename();
    }
}

function filterFiles(): void {
    page.stageFilter.value = filtered.value ? null : props.stage.id;
}

const canStart = computed(() => props.stage.status === 'todo' && lock.value !== 'lyrics_before_melody');

const menu = computed<MenuEntry[]>(() => {
    const entries: MenuEntry[] = [];
    if (canStart.value) {
        entries.push({
            id: 'mark-in-progress',
            label: t('song.stage.menu.inProgress'),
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
                  label: t('song.stage.menu.reopen'),
                  keys: 'S',
                  run: () => {
                      setStatus('todo');
                  },
              }
            : {
                  id: 'skip',
                  label: t('song.stage.menu.skip'),
                  keys: 'S',
                  run: () => {
                      setStatus('skipped');
                  },
              },
        { id: 'rename', label: t('song.stage.menu.rename'), keys: 'R', run: startRename },
        {
            id: 'link-files',
            label: t('song.stage.menu.link'),
            keys: 'L',
            run: () => void (mastering.value ? page.linkMasters() : page.linkToStage(props.stage)),
        },
        SEPARATOR,
        { id: 'remove-stage', label: t('song.stage.menu.remove'), keys: '⌫', danger: true, run: () => void page.removeStage(props.stage) },
    );
    return entries;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey) {
        return;
    }
    if (event.altKey) {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            emit('move', event.key === 'ArrowUp' ? -1 : 1);
        }
        return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === ' ') {
        event.preventDefault();
        toggle();
    } else if (key === 'p') {
        if (canStart.value) {
            setStatus('in_progress');
        }
    } else if (key === 's') {
        setStatus(stageStatusAfterSkip(props.stage));
    } else if (key === 'Enter' || key === 'r') {
        event.preventDefault();
        startRename();
    } else if (key === 'l') {
        void (mastering.value ? page.linkMasters() : page.linkToStage(props.stage));
    } else if (key === 'Backspace' || key === 'Delete') {
        event.preventDefault();
        void page.removeStage(props.stage);
    }
}
</script>

<template>
    <li
        :class="[
            'stage-row',
            `stage-row--${stage.status}`,
            {
                'stage-row--current': current,
                'stage-row--editing': page.editing.value,
                'stage-row--drop': drop.active.value,
                'stage-row--late': late,
            },
        ]"
        :data-stage="stage.id"
        data-stage-row
        :aria-label="title"
        :tabindex="focusable ? 0 : -1"
        @keydown="onKeydown"
        @focus="emit('focused')"
        @contextmenu="contextMenu.open($event, menu)"
        v-on="drop.on"
    >
        <span v-if="page.editing.value" class="stage-row__grip" :title="t('ui.dragToReorder')" aria-hidden="true">
            <GripVertical class="stage-row__grip-icon" />
        </span>
        <span class="stage-row__number tnum">{{ stage.position + 1 }}</span>
        <StatusCheck
            :status="stage.status"
            :label="title"
            :late="late"
            :locked="lock !== null"
            :description="description"
            @toggle="toggle"
        />
        <span class="stage-row__name">
            <input
                v-if="inline"
                ref="input"
                v-model="draft"
                type="text"
                class="stage-row__input"
                :aria-label="t('song.stage.renameLabel', { stage: title })"
                :placeholder="stage.key === null ? undefined : t(`stages.${stage.key}.title`)"
                :maxlength="STAGE_TITLE_MAX"
                autocomplete="off"
                spellcheck="false"
                @keydown="onInputKeydown"
                @blur="onBlur"
            />
            <template v-else>
                <span class="stage-row__title">{{ title }}</span>
                <Lock v-if="lock !== null" class="stage-row__lock" aria-hidden="true" />
            </template>
        </span>
        <span class="stage-row__meta">
            <span v-if="meta.kind === 'done'" class="stage-row__state">{{
                meta.day === null ? t('song.stage.done') : t('song.stage.doneOn', { day: format.day(meta.day, today) })
            }}</span>
            <span v-else-if="meta.kind === 'now'" class="stage-row__state stage-row__state--now">{{ t('song.stage.now') }}</span>
            <span v-else-if="meta.kind === 'skipped'" class="stage-row__state">{{ t('song.stage.skipped') }}</span>
            <button
                v-if="fileCount > 0"
                type="button"
                :class="['stage-row__files', { 'stage-row__files--on': filtered }]"
                :aria-pressed="filtered"
                :aria-label="t('song.stage.filesAria', { n: fileCount, stage: title }, fileCount)"
                tabindex="-1"
                @click="filterFiles"
            >
                {{ t('song.stage.files', { n: fileCount }, fileCount) }}
            </button>
        </span>
        <RowMenu :items="menu" />
        <span v-if="hasDetails" class="stage-row__details">
            <span v-if="meta.kind === 'locked'" class="stage-row__lock-note">{{
                meta.lock === 'lyrics_before_melody' ? t('song.stage.lockedStart') : t('song.stage.lockedDone')
            }}</span>
            <span v-if="neededText !== null" :class="['stage-row__needed', { 'stage-row__needed--late': needed?.late != null }]">{{
                neededText
            }}</span>
            <template v-if="masters !== null">
                <span v-if="masters.kind === 'none'">{{ t('song.stage.noMaster') }}</span>
                <span v-else-if="masters.kind === 'noFinal'" class="stage-row__masters">
                    <span>{{ t('song.stage.mastersNoFinal', { n: masters.count }, masters.count) }}</span>
                    <BaseButton
                        v-if="masters.suggested !== null"
                        size="compact"
                        variant="ghost"
                        class="stage-row__action"
                        @click="masters.suggested !== null && page.chooseFinal(masters.suggested)"
                        >{{ t('song.stage.markFinal', { n: masters.suggested.version ?? 0 }) }}</BaseButton
                    >
                </span>
                <span v-else-if="masters.kind === 'final'" class="stage-row__final">
                    {{ t('song.stage.finalMaster') }}
                    <span class="stage-row__version tnum">{{ masters.master.version }}<KeeperEllipse /></span>
                </span>
                <span v-else class="stage-row__masters stage-row__masters--missing">
                    <span>{{ t('song.stage.finalMissing') }}</span>
                    <BaseButton size="compact" variant="ghost" class="stage-row__action" @click="page.locate(masters.master)">{{
                        t('files.locate')
                    }}</BaseButton>
                </span>
            </template>
        </span>
        <p v-if="error !== null" class="stage-row__error" role="alert">{{ error }}</p>
        <p v-if="drop.active.value" class="stage-row__drop">
            {{ mastering ? t('files.drop.masters') : t('files.drop.stage', { target: title }) }}
            <span class="stage-row__safe">{{ t('files.drop.safe') }}</span>
        </p>
    </li>
</template>

<style scoped>
.stage-row {
    position: relative;
    display: grid;
    grid-template-columns: var(--gutter-number) 1.75rem minmax(0, 1fr) auto 2rem;
    align-items: center;
    gap: 0 var(--space-2);
    min-height: var(--row-min);
    padding: 0.25rem 0;
    border-top: var(--rule) solid var(--color-rule);
}

.stage-row--editing {
    grid-template-columns: 1.25rem var(--gutter-number) 1.75rem minmax(0, 1fr) auto 2rem;
}

.stage-row:hover {
    background: var(--color-hover);
}

.stage-row:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.stage-row__grip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-muted);
    cursor: grab;
}

.stage-row__grip-icon {
    width: 1rem;
    height: 1rem;
}

.stage-row__number {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1 var(--font-sleeve);
    text-align: right;
}

.stage-row--current .stage-row__number {
    color: var(--color-ink);
    font-weight: 600;
}

.stage-row__name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
}

.stage-row__title {
    min-width: 0;
    overflow-wrap: break-word;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stage-row--current .stage-row__title {
    font-weight: 600;
}

.stage-row--skipped .stage-row__title {
    color: var(--color-muted);
    text-decoration: line-through;
    text-decoration-color: var(--color-muted);
}

.stage-row__lock {
    flex-shrink: 0;
    width: 0.75rem;
    height: 0.75rem;
    color: var(--color-muted);
}

.stage-row__input {
    width: 100%;
    height: var(--control-height-compact);
    padding: 0 var(--space-2);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stage-row__input::placeholder {
    color: var(--color-muted);
}

.stage-row__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: flex-end;
    gap: 0 var(--space-2);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.stage-row__details {
    display: flex;
    flex-wrap: wrap;
    grid-column: 3 / 5;
    align-items: baseline;
    gap: 0 var(--space-3);
    padding-bottom: 0.125rem;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.stage-row--editing .stage-row__details {
    grid-column: 4 / 6;
}

.stage-row__state--now {
    color: var(--color-ink);
    font-weight: 600;
}

.stage-row__needed {
    color: var(--color-ink);
}

.stage-row__needed--late {
    color: var(--color-late);
    font-weight: 500;
}

.stage-row__masters {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-1);
}

.stage-row__masters--missing {
    color: var(--color-missing);
}

.stage-row__action {
    margin: calc(-1 * var(--space-1)) 0;
}

.stage-row__final {
    color: var(--color-ink);
    font-weight: 500;
}

.stage-row__version {
    position: relative;
    display: inline-block;
    margin: 0 0.25rem 0 0.375rem;
    padding: 0 0.125rem;
}

.stage-row__files {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
}

.stage-row__files:hover,
.stage-row__files--on {
    color: var(--color-ink);
    text-decoration-color: currentColor;
}

.stage-row__error,
.stage-row__drop {
    grid-column: 3 / 5;
    padding-bottom: var(--space-1);
}

.stage-row--editing .stage-row__error,
.stage-row--editing .stage-row__drop {
    grid-column: 4 / 6;
}

.stage-row__error {
    color: var(--color-late);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.stage-row__drop {
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.stage-row__safe {
    color: var(--color-muted);
    font-weight: 400;
}

.stage-row--drop::after {
    position: absolute;
    inset: 0;
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}
</style>
