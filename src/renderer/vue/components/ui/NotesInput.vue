<script setup lang="ts">
import { ref } from 'vue';

withDefaults(
    defineProps<{
        id?: string | undefined;
        placeholder?: string | undefined;
        invalid?: boolean;
        maxlength?: number | undefined;
        describedBy?: string | undefined;
        label?: string | undefined;
        rows?: number;
    }>(),
    { id: undefined, placeholder: undefined, invalid: false, maxlength: undefined, describedBy: undefined, label: undefined, rows: 4 },
);

const emit = defineEmits<{ blur: [] }>();

const model = defineModel<string>({ required: true });
const area = ref<HTMLTextAreaElement | null>(null);

defineExpose({ focus: () => area.value?.focus() });
</script>

<template>
    <textarea
        :id="id"
        ref="area"
        v-model="model"
        :class="['notes-input', { 'notes-input--invalid': invalid }]"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :rows="rows"
        :aria-invalid="invalid || undefined"
        :aria-describedby="describedBy"
        :aria-label="label"
        @blur="emit('blur')"
    />
</template>

<style scoped>
.notes-input {
    width: 100%;
    min-height: 6rem;
    padding: var(--space-2) var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--notes) / 1.6 var(--font-notes);
    resize: vertical;
}

.notes-input::placeholder {
    color: var(--color-muted);
}

.notes-input:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.notes-input--invalid {
    border-color: var(--color-late-mark);
}
</style>
