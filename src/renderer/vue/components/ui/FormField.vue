<script setup lang="ts">
import { useId } from 'vue';
import FieldError from './FieldError.vue';

withDefaults(defineProps<{ label: string; error?: string | null; hint?: string | null; group?: boolean }>(), {
    error: null,
    hint: null,
    group: false,
});

defineSlots<{ default(props: { id: string; describedBy: string | undefined; invalid: boolean }): unknown; after?: () => unknown }>();

const id = useId();
const hintId = `${id}-hint`;
</script>

<template>
    <div v-if="group" :class="['form-field', { 'form-field--invalid': error !== null }]" role="group" :aria-labelledby="`${id}-label`">
        <span :id="`${id}-label`" class="form-field__label">{{ label }}</span>
        <div class="form-field__control">
            <slot :id="id" :described-by="error !== null || hint !== null ? hintId : undefined" :invalid="error !== null" />
            <FieldError v-if="error !== null" :id="hintId">{{ error }}</FieldError>
            <span v-else-if="hint !== null" :id="hintId" class="form-field__hint">{{ hint }}</span>
            <slot name="after" />
        </div>
    </div>
    <div v-else :class="['form-field', { 'form-field--invalid': error !== null }]">
        <label :for="id" class="form-field__label">{{ label }}</label>
        <div class="form-field__control">
            <slot :id="id" :described-by="error !== null || hint !== null ? hintId : undefined" :invalid="error !== null" />
            <FieldError v-if="error !== null" :id="hintId">{{ error }}</FieldError>
            <span v-else-if="hint !== null" :id="hintId" class="form-field__hint">{{ hint }}</span>
            <slot name="after" />
        </div>
    </div>
</template>

<style scoped>
.form-field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
}

.form-field__label {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.form-field__control {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
}

.form-field__hint {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
