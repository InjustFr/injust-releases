<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui';

defineProps<{ id?: string | undefined; describedBy?: string | undefined }>();

const model = defineModel<boolean>({ required: true });
</script>

<template>
    <SwitchRoot v-bind="id === undefined ? {} : { id }" v-model="model" class="switch" :aria-describedby="describedBy">
        <SwitchThumb class="switch__thumb" />
    </SwitchRoot>
</template>

<style scoped>
.switch {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    width: 2rem;
    height: 1.125rem;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: 0.5625rem;
    background: transparent;
    transition: background var(--duration-overlay) var(--ease-out);
}

.switch[data-state='checked'] {
    border-color: var(--color-ink);
    background: var(--color-ink);
}

.switch__thumb {
    display: block;
    width: 0.75rem;
    height: 0.75rem;
    border-radius: var(--radius-sound);
    background: var(--color-subtle);
    transition: transform var(--duration-overlay) var(--ease-out);
}

.switch__thumb[data-state='checked'] {
    background: var(--color-on-ink);
    transform: translateX(0.875rem);
}
</style>
