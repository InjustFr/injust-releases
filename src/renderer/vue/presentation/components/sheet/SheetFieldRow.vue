<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SheetFieldView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import CopyButton from './CopyButton.vue';
import { useContextMenu } from '../../../application/useContextMenu';
import {
    checkText,
    copyReason,
    emptyText,
    fieldLabelKey,
    isFileCheck,
    missingKey,
    valueText,
    type SheetWords,
} from '../../../domain/sheet/fields';
import { isTyping } from '../../ui/roving';
import type { MenuEntry } from '../../../domain/ui/menu';

const props = withDefaults(
    defineProps<{ field: SheetFieldView; words: SheetWords; showLabel?: boolean; sub?: boolean; extra?: string | null }>(),
    { showLabel: true, sub: false, extra: null },
);
const emit = defineEmits<{ edit: [field: SheetFieldView]; copied: [label: string] }>();

const { t } = useI18n();
const contextMenu = useContextMenu();
const copyButton = useTemplateRef<InstanceType<typeof CopyButton>>('copyButton');
const unfolded = ref(false);
const lyricsId = useId();

const label = computed(() => t(fieldLabelKey(props.field)));
const value = computed(() => valueText(props.field, props.words));
const empty = computed(() => emptyText(props.field, props.words));
const checks = computed(() =>
    props.field.checks.map((check) => ({ key: check.key, file: isFileCheck(check), text: checkText(check, props.words) })),
);
const editable = computed(() => props.field.edit !== null);
const lines = computed(() => (props.field.value.type === 'lines' ? props.field.value.text : null));
const shown = computed(() => {
    if (props.field.state === 'missing') {
        return t(missingKey(props.field));
    }
    return props.field.state === 'empty' ? empty.value : value.value;
});
const rowLabel = computed(() => `${label.value}: ${shown.value}`);

function edit(): void {
    if (editable.value) {
        emit('edit', props.field);
    }
}

function copy(): void {
    void copyButton.value?.copy();
}

const menu = computed<MenuEntry[]>(() => [
    { id: 'copy-field', label: t('sheet.copyField', { field: label.value }), enabled: props.field.copy !== null, run: copy },
    { id: 'edit-field', label: t('sheet.editField', { field: label.value }), enabled: editable.value, run: edit },
]);

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) {
        return;
    }
    if (event.key === 'c') {
        event.preventDefault();
        copy();
    } else if (event.key === 'Enter') {
        event.preventDefault();
        edit();
    }
}
</script>

<template>
    <div
        :class="['sheet-field', { 'sheet-field--sub': sub, 'sheet-field--repeat': !showLabel }]"
        tabindex="0"
        role="group"
        :aria-label="rowLabel"
        :data-field="field.key"
        data-sheet-field
        @keydown="onKeydown"
        @contextmenu="contextMenu.open($event, menu)"
    >
        <span :class="['sheet-field__label', { 'visually-hidden': !showLabel }]">{{ label }}</span>
        <div class="sheet-field__value">
            <button
                v-if="field.state === 'missing'"
                type="button"
                tabindex="-1"
                class="sheet-field__missing"
                :disabled="!editable"
                :aria-label="t('sheet.editField', { field: label })"
                @click="edit"
            >
                {{ shown }}
            </button>
            <span v-else-if="field.state === 'empty'" class="sheet-field__empty">
                <button
                    v-if="editable"
                    type="button"
                    tabindex="-1"
                    class="sheet-field__text sheet-field__text--muted"
                    :aria-label="t('sheet.editField', { field: label })"
                    @click="edit"
                >
                    {{ shown }}
                </button>
                <template v-else>{{ shown }}</template>
            </span>
            <span v-else class="sheet-field__ok">
                <button
                    v-if="editable"
                    type="button"
                    tabindex="-1"
                    class="sheet-field__text tnum"
                    :aria-label="t('sheet.editField', { field: label })"
                    @click="edit"
                >
                    {{ shown }}
                </button>
                <span v-else class="sheet-field__text sheet-field__text--plain tnum">{{ shown }}</span>
                <BaseButton
                    v-if="lines !== null"
                    size="compact"
                    variant="ghost"
                    :aria-expanded="unfolded"
                    :aria-controls="lyricsId"
                    @click="unfolded = !unfolded"
                    >{{ unfolded ? t('common.hide') : t('common.show') }}</BaseButton
                >
            </span>
            <p v-if="extra !== null" class="sheet-field__check">{{ extra }}</p>
            <p v-if="lines !== null" v-show="unfolded" :id="lyricsId" class="sheet-field__lyrics">{{ lines }}</p>
            <p v-for="check in checks" :key="check.key" :class="['sheet-field__check', { 'sheet-field__check--file': check.file }]">
                {{ check.text }}
            </p>
        </div>
        <CopyButton
            ref="copyButton"
            class="sheet-field__copy"
            :text="field.copy"
            :field="label"
            :reason="copyReason(field)"
            @copied="emit('copied', $event)"
        />
    </div>
</template>

<style scoped>
.sheet-field {
    display: grid;
    grid-template-columns: 11rem minmax(0, 1fr) 2rem;
    align-items: start;
    gap: var(--space-1) var(--space-4);
    min-height: var(--row-min);
    padding: var(--space-1) 0;
    border-bottom: var(--rule) solid var(--color-rule);
    outline: none;
}

.sheet-field:focus-visible {
    border-radius: var(--radius-control);
    background: var(--color-hover);
    box-shadow: 0 0 0 var(--focus-width) var(--color-ink);
}

.sheet-field--repeat {
    border-top: none;
}

.sheet-field__label {
    padding-top: 0.3125rem;
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
    overflow-wrap: anywhere;
}

.sheet-field--sub .sheet-field__label {
    padding-left: var(--space-4);
}

.sheet-field__value {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    padding-top: 0.1875rem;
}

.sheet-field__ok,
.sheet-field__empty {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    min-width: 0;
}

.sheet-field__text {
    min-width: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
    text-align: left;
    overflow-wrap: anywhere;
}

button.sheet-field__text:hover {
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
}

.sheet-field__text--muted {
    color: var(--color-muted);
}

.sheet-field__empty {
    color: var(--color-muted);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.sheet-field__missing {
    align-self: flex-start;
    padding: 0.0625rem var(--space-2);
    border: var(--rule) dashed var(--color-subtle);
    border-radius: var(--radius-box);
    background: transparent;
    color: var(--color-muted);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.sheet-field__missing:hover:not(:disabled) {
    border-color: var(--color-ink);
    color: var(--color-ink);
}

.sheet-field__check {
    max-width: var(--measure);
    color: var(--color-ink);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.sheet-field__check--file {
    color: var(--color-missing);
}

.sheet-field__lyrics {
    max-width: var(--measure);
    padding: var(--space-2) 0;
    font: 400 var(--notes) / 1.6 var(--font-notes);
    white-space: pre-wrap;
}

@container sheet (max-width: 40rem) {
    .sheet-field {
        grid-template-columns: minmax(0, 1fr) 2rem;
    }

    .sheet-field__label {
        grid-column: 1;
        padding-top: 0;
    }

    .sheet-field__value {
        grid-column: 1;
        padding-top: 0;
    }

    .sheet-field__copy {
        grid-column: 2;
        grid-row: 1 / span 2;
        align-self: center;
    }

    .sheet-field--repeat .sheet-field__copy {
        grid-row: 1;
    }
}
</style>
