<script setup lang="ts" generic="T extends string">
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui';

defineProps<{ options: readonly { value: T; label: string }[]; label: string }>();

const model = defineModel<T>({ required: true });

const slots = defineSlots<{ option?: (props: { value: T }) => unknown }>();
</script>

<template>
    <RadioGroupRoot v-model="model" class="radio-group" :aria-label="label">
        <div v-for="option in options" :key="option.value" class="radio-group__option">
            <label class="radio-group__line">
                <RadioGroupItem :value="option.value" class="radio-group__item">
                    <RadioGroupIndicator class="radio-group__dot" />
                </RadioGroupItem>
                <span class="radio-group__label">{{ option.label }}</span>
            </label>
            <div v-if="slots.option && model === option.value" class="radio-group__more">
                <slot name="option" :value="option.value" />
            </div>
        </div>
    </RadioGroupRoot>
</template>

<style scoped>
.radio-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.radio-group__option {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.radio-group__line {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    align-self: flex-start;
}

.radio-group__item {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    padding: 0;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-sound);
    background: transparent;
}

.radio-group__item[data-state='checked'] {
    border-color: var(--color-ink);
}

.radio-group__dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: var(--radius-sound);
    background: var(--color-ink);
}

.radio-group__label {
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.radio-group__more {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-left: calc(1rem + var(--space-2));
}
</style>
