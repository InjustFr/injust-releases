<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ClipView, DayString, FileLinkView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import RowMenu from '../ui/RowMenu.vue';
import FileTypeTile from '../files/FileTypeTile.vue';
import ClipFacts from './ClipFacts.vue';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { useClipActions } from '../../../application/useClipActions';
import { useClipSource } from '../../../application/useClipSource';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFileActions } from '../../../application/useFileActions';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { useLocate } from '../../../application/useLocate';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ clip: ClipView; today: DayString; siblings: readonly FileLinkView[]; focusable: boolean; selected: boolean }>();

const emit = defineEmits<{ focused: []; select: [on: boolean, range: boolean] }>();

let range = false;

function noteRange(event: MouseEvent): void {
    range = event.shiftKey;
}

function select(on: boolean): void {
    emit('select', on, range);
    range = false;
}

const { t } = useI18n();
const format = useDayFormat();
const toast = useToast();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const fileActions = useFileActions();
const locate = useLocate();
const contextMenu = useContextMenu();
const sourceOf = useClipSource();

const name = computed(() => actions.nameOf(props.clip));
const source = computed(() => sourceOf(props.clip));
const used = computed(() => props.clip.state === 'used');

const stateText = computed<string | null>(() => {
    const clip = props.clip;
    const day = (value: DayString): string => format.value.day(value, props.today);
    switch (clip.state) {
        case 'used':
            return clip.usedOn === null ? t('footage.filter.used') : t('footage.state.used', { day: day(clip.usedOn) });
        case 'picked':
            return clip.pickedFor === null
                ? t('footage.filter.picked')
                : t(clip.pickedFor.status === 'skipped' ? 'footage.state.pickedSkipped' : 'footage.state.picked', {
                      day: day(clip.pickedFor.day),
                  });
        case 'unsorted':
            return null;
        case 'ready':
            return clip.link.missing ? null : t('footage.state.ready');
    }
});

function openClip(): void {
    if (props.clip.link.missing) {
        locate.open(props.clip.link, props.siblings);
        return;
    }
    actions.open(props.clip.link.id);
}

function pickFor(): void {
    dialogs.pickPost(props.clip);
}

const primary = computed(() => {
    if (props.clip.link.missing) {
        return { label: t('files.locate'), run: openClip };
    }
    if (props.clip.state === 'unsorted') {
        return {
            label: t('footage.menu.tag'),
            run: () => {
                dialogs.tag([props.clip]);
            },
        };
    }
    return null;
});

const menu = computed<MenuEntry[]>(() => {
    const clip = props.clip;
    const entries: MenuEntry[] = [];
    if (clip.link.missing) {
        entries.push({ id: 'locate', label: t('files.locate'), run: openClip });
    } else {
        entries.push(
            { id: 'open-clip', label: t('common.openDefault'), keys: '↩', run: openClip },
            {
                id: 'quick-look',
                label: t('footage.menu.quickLook'),
                keys: '␣',
                run: () => {
                    actions.quickLook(clip.link.id);
                },
            },
            {
                id: 'show-in-finder',
                label: t('common.showInFinder'),
                run: () => {
                    actions.reveal(clip.link.id);
                },
            },
        );
    }
    entries.push(SEPARATOR, {
        id: 'tag-clip',
        label: t('footage.menu.tag'),
        keys: 'T',
        run: () => {
            dialogs.tag([clip]);
        },
    });
    entries.push({ id: 'pick-clip', label: t('footage.menu.pickFor'), keys: 'P', run: pickFor });
    if (clip.pickedFor !== null) {
        entries.push({ id: 'unpick-clip', label: t('footage.menu.unpick'), run: () => void actions.unpick(clip) });
    }
    if (clip.usedByHand) {
        entries.push({ id: 'mark-clip-unused', label: t('footage.menu.markUnused'), run: () => void actions.markUnused([clip]) });
    } else if (clip.pickedFor === null) {
        entries.push({
            id: 'mark-clip-used',
            label: t('footage.menu.markUsed'),
            run: () => {
                dialogs.markUsed([clip]);
            },
        });
    }
    entries.push(
        SEPARATOR,
        {
            id: 'copy-path',
            label: t('common.copyPath'),
            run: () => {
                navigator.clipboard.writeText(clip.link.absolutePath).then(() => {
                    toast.success(t('common.pathCopied'));
                }, actions.fail);
            },
        },
        {
            id: 'unlink',
            label: t('files.unlink'),
            danger: true,
            run: () => void fileActions.unlink(clip.link, { owner: name.value, cover: false }),
        },
    );
    return entries;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'Enter') {
        event.preventDefault();
        openClip();
    } else if (key === ' ') {
        event.preventDefault();
        if (!props.clip.link.missing) {
            actions.quickLook(props.clip.link.id);
        }
    } else if (key === 't') {
        event.preventDefault();
        dialogs.tag([props.clip]);
    } else if (key === 'p') {
        event.preventDefault();
        pickFor();
    }
}
</script>

<template>
    <li
        :id="`clip-${clip.link.id}`"
        :class="['clip-row', { 'clip-row--used': used, 'clip-row--missing': clip.link.missing, 'clip-row--selected': selected }]"
        data-clip-row
        role="group"
        :aria-label="name"
        :tabindex="focusable ? 0 : -1"
        @keydown="onKeydown"
        @focus="emit('focused')"
        @contextmenu="contextMenu.open($event, menu)"
    >
        <span class="clip-row__check" @click.capture="noteRange">
            <BaseCheckbox :model-value="selected" :label="t('footage.select', { name })" hide-label @update:model-value="select" />
        </span>
        <FileTypeTile class="clip-row__tile" :file="clip.link" />
        <span class="clip-row__body">
            <span class="clip-row__line">
                <span class="clip-row__name">{{ name }}</span>
                <span class="clip-row__kind">{{ clip.kind === null ? t('footage.noKind') : t(`postKinds.${clip.kind}.name`) }}</span>
            </span>
            <span class="clip-row__meta">
                <ClipFacts :probe="clip.probe" :missing="clip.link.missing" />
                <span v-if="source !== null" class="clip-row__source">{{ source }}</span>
            </span>
        </span>
        <span class="clip-row__state">{{ stateText }}</span>
        <span class="clip-row__actions">
            <BaseButton v-if="primary !== null" size="compact" @click="primary.run()">{{ primary.label }}</BaseButton>
        </span>
        <RowMenu :items="menu" />
    </li>
</template>

<style scoped>
.clip-row {
    display: grid;
    grid-template-columns: 1rem 2rem minmax(0, 1fr) auto auto 2rem;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.clip-row:first-child {
    border-top: none;
}

.clip-row:hover {
    background: var(--color-hover);
}

.clip-row--selected {
    background: var(--color-selected);
}

.clip-row__check {
    display: inline-flex;
}

.clip-row:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.clip-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.clip-row__line {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-3);
    min-width: 0;
}

.clip-row__name {
    min-width: 0;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.clip-row__kind {
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.clip-row__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.clip-row__source {
    overflow-wrap: anywhere;
}

.clip-row__state {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
}

.clip-row__actions {
    display: inline-flex;
}

.clip-row--used .clip-row__name,
.clip-row--used .clip-row__kind {
    color: var(--color-muted);
}

.clip-row--missing .clip-row__name {
    color: var(--color-missing);
}

@container main (max-width: 40rem) {
    .clip-row {
        grid-template-columns: 1rem 2rem minmax(0, 1fr) auto 2rem;
    }

    .clip-row__state {
        grid-row: 2;
        grid-column: 3;
        text-align: left;
    }

    .clip-row__actions {
        grid-row: 1;
        grid-column: 4;
    }
}
</style>
