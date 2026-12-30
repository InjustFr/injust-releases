<script setup lang="ts">
import { computed } from 'vue';
import { Minus, Plus } from '@lucide/vue';
import { NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput, NumberFieldRoot } from 'reka-ui';

const props = withDefaults(
    defineProps<{
        id?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
        step?: number;
        fractionDigits?: number;
        invalid?: boolean;
        describedBy?: string | undefined;
        suffix?: string | null;
        decrementLabel: string;
        incrementLabel: string;
        field?: string | undefined;
    }>(),
    {
        id: undefined,
        min: undefined,
        max: undefined,
        step: 1,
        fractionDigits: 0,
        invalid: false,
        describedBy: undefined,
        suffix: null,
        field: undefined,
    },
);

const model = defineModel<number | null>({ required: true });

function update(next: number | undefined): void {
    model.value = next === undefined || Number.isNaN(next) ? null : next;
}

const bounds = computed(() => ({
    ...(props.min === undefined ? {} : { min: props.min }),
    ...(props.max === undefined ? {} : { max: props.max }),
}));

const format = computed<Intl.NumberFormatOptions>(() => ({ useGrouping: false, maximumFractionDigits: props.fractionDigits }));
</script>

<template>
    <NumberFieldRoot
        :model-value="model"
        v-bind="bounds"
        :class="['number-field', { 'number-field--invalid': invalid }]"
        :step="step"
        :step-snapping="false"
        :format-options="format"
        disable-wheel-change
        @update:model-value="update"
    >
        <NumberFieldDecrement class="number-field__step" :aria-label="decrementLabel"
            ><Minus class="number-field__icon" aria-hidden="true"
        /></NumberFieldDecrement>
        <NumberFieldInput
            :id="id"
            class="number-field__input tnum"
            :data-field="field"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedBy"
        />
        <span v-if="suffix !== null" class="number-field__suffix" aria-hidden="true">{{ suffix }}</span>
        <NumberFieldIncrement class="number-field__step" :aria-label="incrementLabel"
            ><Plus class="number-field__icon" aria-hidden="true"
        /></NumberFieldIncrement>
    </NumberFieldRoot>
</template>

<style scoped>
.number-field {
    display: inline-flex;
    align-items: center;
    width: 100%;
    height: var(--control-height);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
}

.number-field:focus-within {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.number-field--invalid {
    border-color: var(--color-late-mark);
}

.number-field__input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0 var(--space-2);
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    outline: none;
}

.number-field__suffix {
    padding-right: var(--space-2);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1 var(--font-sleeve);
}

.number-field__step {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 100%;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-muted);
}

.number-field__step:hover:not(:disabled) {
    background: var(--color-hover);
    color: var(--color-ink);
}

.number-field__step:disabled {
    opacity: 0.4;
}

.number-field__icon {
    width: 0.875rem;
    height: 0.875rem;
}
</style>
