<script setup lang="ts">
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';

defineProps<{ text: string }>();
</script>

<template>
    <TooltipRoot>
        <TooltipTrigger as-child>
            <span class="hint-tip" tabindex="-1"><slot /></span>
        </TooltipTrigger>
        <TooltipPortal>
            <TooltipContent class="hint-tip__content" side="bottom" :side-offset="4">{{ text }}</TooltipContent>
        </TooltipPortal>
    </TooltipRoot>
</template>

<style scoped>
.hint-tip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
}
</style>

<style>
.hint-tip__content {
    z-index: var(--z-tooltip);
    max-width: 20rem;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
