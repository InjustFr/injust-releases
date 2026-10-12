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
        inputmode?: 'text' | 'numeric' | undefined;
        secret?: boolean;
    }>(),
    {
        id: undefined,
        placeholder: undefined,
        invalid: false,
        maxlength: undefined,
        describedBy: undefined,
        label: undefined,
        inputmode: undefined,
        secret: false,
    },
);

const model = defineModel<string>({ required: true });
const input = ref<HTMLInputElement | null>(null);

defineExpose({ focus: () => input.value?.focus() });
</script>

<template>
    <input
        :id="id"
        ref="input"
        v-model="model"
        :type="secret ? 'password' : 'text'"
        :class="['text-input', { 'text-input--invalid': invalid }]"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :aria-invalid="invalid || undefined"
        :aria-describedby="describedBy"
        :aria-label="label"
        :inputmode="inputmode"
        autocomplete="off"
        spellcheck="false"
    />
</template>

<style scoped>
.text-input {
    width: 100%;
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.text-input::placeholder {
    color: var(--color-muted);
}

.text-input:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.text-input--invalid {
    border-color: var(--color-late-mark);
}
</style>
