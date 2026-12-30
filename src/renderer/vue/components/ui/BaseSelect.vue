<script setup lang="ts" generic="T extends string | null">
import { computed } from 'vue';
import { Check, ChevronDown } from '@lucide/vue';
import {
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectLabel,
    SelectPortal,
    SelectRoot,
    SelectTrigger,
    SelectValue,
    SelectViewport,
} from 'reka-ui';

export interface SelectOption<V> {
    value: V;
    label: string;
    group?: string;
}

const props = defineProps<{ options: readonly SelectOption<T>[]; label: string }>();

const model = defineModel<T>({ required: true });

defineOptions({ inheritAttrs: false });

const NONE = '__none__';
const itemValue = (value: T): string => value ?? NONE;

const groups = computed(() => {
    const found: { label: string | null; options: SelectOption<T>[] }[] = [];
    for (const option of props.options) {
        const label = option.group ?? null;
        const last = found.at(-1);
        if (last?.label === label) {
            last.options.push(option);
        } else {
            found.push({ label, options: [option] });
        }
    }
    return found;
});

const selected = computed({
    get: () => itemValue(model.value),
    set: (value: string) => {
        const option = props.options.find((candidate) => itemValue(candidate.value) === value);
        if (option !== undefined) {
            model.value = option.value;
        }
    },
});
</script>

<template>
    <SelectRoot v-model="selected">
        <SelectTrigger class="control select" :aria-label="label" v-bind="$attrs">
            <SelectValue class="select__value">{{ options.find((option) => option.value === model)?.label }}</SelectValue>
            <ChevronDown class="select__chevron" aria-hidden="true" />
        </SelectTrigger>
        <SelectPortal>
            <SelectContent class="popover select__content" position="popper" :side-offset="4">
                <SelectViewport class="select__viewport">
                    <SelectGroup v-for="(group, index) in groups" :key="group.label ?? index">
                        <SelectLabel v-if="group.label !== null" class="select__group">{{ group.label }}</SelectLabel>
                        <SelectItem
                            v-for="option in group.options"
                            :key="itemValue(option.value)"
                            :value="itemValue(option.value)"
                            class="popover__item"
                        >
                            <SelectItemText>{{ option.label }}</SelectItemText>
                            <SelectItemIndicator class="popover__hint"
                                ><Check class="select__check" aria-hidden="true"
                            /></SelectItemIndicator>
                        </SelectItem>
                    </SelectGroup>
                </SelectViewport>
            </SelectContent>
        </SelectPortal>
    </SelectRoot>
</template>

<style scoped>
.select {
    justify-content: space-between;
    gap: var(--space-2);
    min-width: 14rem;
    text-align: left;
}

.select__value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.select__chevron {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    color: var(--color-muted);
}
</style>

<style>
.select__group {
    padding: var(--space-2) var(--space-3) var(--space-1);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.select__viewport {
    max-height: inherit;
    overflow-y: auto;
}

.select__check {
    width: 0.875rem;
    height: 0.875rem;
}

.select__content {
    min-width: var(--reka-select-trigger-width);
    max-height: var(--reka-select-content-available-height);
    overflow: hidden;
}
</style>
