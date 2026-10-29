<script setup lang="ts">
import { useId } from 'vue';
import { Check } from '@lucide/vue';
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';

withDefaults(defineProps<{ label: string; disabled?: boolean; hideLabel?: boolean }>(), { disabled: false, hideLabel: false });

const model = defineModel<boolean>({ required: true });
const id = useId();
</script>

<template>
    <span class="checkbox">
        <CheckboxRoot :id="id" v-model="model" class="checkbox__box" :disabled="disabled">
            <CheckboxIndicator class="checkbox__indicator"
                ><Check class="checkbox__glyph" :stroke-width="3" aria-hidden="true"
            /></CheckboxIndicator>
        </CheckboxRoot>
        <slot name="before" />
        <label :for="id" :class="['checkbox__label', { 'visually-hidden': hideLabel }]">{{ label }}</label>
    </span>
</template>

<style scoped>
.checkbox {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
}

.checkbox__box {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    padding: 0;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-box);
    background: transparent;
    color: var(--color-on-ink);
    transition: background var(--duration-overlay) var(--ease-out);
}

.checkbox__box[data-state='checked'] {
    border-color: var(--color-ink);
    background: var(--color-ink);
}

.checkbox__box[data-disabled] {
    border-color: var(--color-subtle);
    background: var(--color-subtle);
    cursor: default;
}

.checkbox__indicator {
    display: inline-flex;
}

.checkbox__glyph {
    width: 0.75rem;
    height: 0.75rem;
}

.checkbox__label {
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}
</style>
