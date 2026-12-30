<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, ChevronDown } from '@lucide/vue';
import {
    ComboboxAnchor,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxItemIndicator,
    ComboboxPortal,
    ComboboxRoot,
    ComboboxTrigger,
    ComboboxViewport,
} from 'reka-ui';
import { searchable } from '../../../domain/releases/addSongs';

export interface ComboOption {
    value: string | null;
    label: string;
    hint?: string;
}

const props = withDefaults(
    defineProps<{
        options: readonly ComboOption[];
        label: string;
        id?: string | undefined;
        placeholder?: string | undefined;
        invalid?: boolean;
        describedBy?: string | undefined;
        field?: string | undefined;
        maxlength?: number | undefined;
        custom?: ((text: string) => string) | null;
        empty?: string | null;
    }>(),
    {
        id: undefined,
        placeholder: undefined,
        invalid: false,
        describedBy: undefined,
        field: undefined,
        maxlength: undefined,
        custom: null,
        empty: null,
    },
);

const model = defineModel<string | null>({ required: true });

const NONE = '__none__';
const CUSTOM = 'custom:';

const open = ref(false);
const typing = ref(false);
const labelOf = (value: string | null): string => props.options.find((option) => option.value === value)?.label ?? value ?? '';
const query = ref(labelOf(model.value));

watch(model, (value) => {
    query.value = labelOf(value);
    typing.value = false;
});

const keyOf = (value: string | null): string => value ?? NONE;

const shown = computed(() => {
    if (!typing.value) {
        return props.options;
    }
    const wanted = searchable(query.value);
    return props.options.filter((option) => option.value !== null && searchable(option.label).includes(wanted));
});

const customText = computed(() => {
    const text = query.value.trim().replace(/\s+/g, ' ');
    if (props.custom === null || !typing.value || text === '') {
        return null;
    }
    const exact = props.options.some((option) => searchable(option.label) === searchable(text));
    return exact ? null : text;
});

function pick(key: string): void {
    if (key.startsWith(CUSTOM)) {
        model.value = key.slice(CUSTOM.length);
    } else {
        const option = props.options.find((candidate) => keyOf(candidate.value) === key);
        model.value = option === undefined ? null : option.value;
    }
    query.value = labelOf(model.value);
    typing.value = false;
}

function onInput(): void {
    typing.value = true;
    open.value = true;
}

function commit(): void {
    if (!typing.value) {
        return;
    }
    const text = query.value.trim().replace(/\s+/g, ' ');
    const match = props.options.find((option) => searchable(option.label) === searchable(text));
    if (match !== undefined) {
        model.value = match.value;
    } else if (text === '') {
        model.value = null;
    } else if (props.custom !== null) {
        model.value = text;
    }
    query.value = labelOf(model.value);
    typing.value = false;
}

function onOpen(value: boolean): void {
    open.value = value;
    if (!value) {
        commit();
    }
}
</script>

<template>
    <ComboboxRoot
        :open="open"
        :model-value="keyOf(model)"
        ignore-filter
        open-on-click
        :reset-search-term-on-blur="false"
        :reset-search-term-on-select="false"
        class="combobox"
        @update:open="onOpen"
    >
        <ComboboxAnchor :class="['control', 'combobox__anchor', { 'combobox__anchor--invalid': invalid }]">
            <ComboboxInput
                :id="id"
                v-model="query"
                class="combobox__input"
                :placeholder="placeholder"
                :aria-label="label"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
                :data-field="field"
                :maxlength="maxlength"
                autocomplete="off"
                spellcheck="false"
                @input="onInput"
                @blur="commit"
            />
            <ComboboxTrigger class="combobox__trigger" :aria-label="label" tabindex="-1">
                <ChevronDown class="combobox__chevron" aria-hidden="true" />
            </ComboboxTrigger>
        </ComboboxAnchor>
        <ComboboxPortal>
            <ComboboxContent class="popover combobox__content" position="popper" :side-offset="4" align="start" @mousedown.prevent>
                <ComboboxViewport class="combobox__viewport">
                    <ComboboxEmpty v-if="customText === null && empty !== null" class="combobox__empty">{{ empty }}</ComboboxEmpty>
                    <ComboboxItem
                        v-if="customText !== null && custom !== null"
                        :value="`${CUSTOM}${customText}`"
                        :text-value="customText"
                        class="popover__item combobox__item"
                        @select="pick(`${CUSTOM}${customText}`)"
                    >
                        {{ custom(customText) }}
                    </ComboboxItem>
                    <ComboboxItem
                        v-for="option in shown"
                        :key="keyOf(option.value)"
                        :value="keyOf(option.value)"
                        :text-value="option.label"
                        class="popover__item combobox__item"
                        @select="pick(keyOf(option.value))"
                    >
                        <span>{{ option.label }}</span>
                        <span v-if="option.hint !== undefined" class="combobox__hint">{{ option.hint }}</span>
                        <ComboboxItemIndicator class="popover__hint"
                            ><Check class="combobox__check" aria-hidden="true"
                        /></ComboboxItemIndicator>
                    </ComboboxItem>
                </ComboboxViewport>
            </ComboboxContent>
        </ComboboxPortal>
    </ComboboxRoot>
</template>

<style scoped>
.combobox {
    width: 100%;
}

.combobox__anchor {
    display: flex;
    width: 100%;
    padding: 0 0 0 var(--space-3);
}

.combobox__anchor:focus-within {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.combobox__anchor--invalid {
    border-color: var(--color-late-mark);
}

.combobox__input {
    flex: 1;
    min-width: 0;
    height: calc(var(--control-height) - 2 * var(--rule));
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    outline: none;
}

.combobox__input::placeholder {
    color: var(--color-muted);
}

.combobox__trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 100%;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-muted);
}

.combobox__chevron {
    width: 1rem;
    height: 1rem;
}
</style>

<style>
.combobox__content {
    width: var(--reka-combobox-trigger-width);
    min-width: 12rem;
    max-height: min(18rem, var(--reka-combobox-content-available-height));
    overflow: hidden;
}

.combobox__viewport {
    max-height: inherit;
    overflow-y: auto;
}

.combobox__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.combobox__hint {
    margin-left: auto;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    white-space: nowrap;
}

.combobox__empty {
    padding: var(--space-2) var(--space-3);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.combobox__check {
    width: 0.875rem;
    height: 0.875rem;
}
</style>
