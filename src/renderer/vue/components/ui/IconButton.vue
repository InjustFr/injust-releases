<script setup lang="ts">
import type { Component } from 'vue';
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { ignoreWhenUnavailable } from '../../ui/unavailableClick';

const props = withDefaults(defineProps<{ icon: Component; label: string; keys?: string | null; disabled?: boolean }>(), {
    keys: null,
    disabled: false,
});

defineOptions({ inheritAttrs: false });

const { t } = useI18n();

const tooltip = (): string => (props.keys === null ? props.label : t('ui.tooltipWithKeys', { label: props.label, keys: props.keys }));
</script>

<template>
    <TooltipRoot>
        <TooltipTrigger as-child>
            <button
                type="button"
                class="icon-button"
                :aria-label="label"
                :aria-disabled="disabled || undefined"
                v-bind="$attrs"
                @click.capture="ignoreWhenUnavailable"
            >
                <component :is="icon" class="icon-button__icon" :stroke-width="1.75" aria-hidden="true" />
            </button>
        </TooltipTrigger>
        <TooltipPortal>
            <TooltipContent class="icon-button__tooltip" side="bottom" :side-offset="4">{{ tooltip() }}</TooltipContent>
        </TooltipPortal>
    </TooltipRoot>
</template>

<style scoped>
.icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
}

.icon-button__icon {
    width: 1.125rem;
    height: 1.125rem;
}

.icon-button:hover:not([aria-disabled='true']) {
    background: var(--color-hover);
}

.icon-button:active:not([aria-disabled='true']) {
    background: var(--color-selected);
}

.icon-button[aria-disabled='true'] {
    color: var(--color-subtle);
}
</style>

<style>
.icon-button__tooltip {
    z-index: var(--z-tooltip);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
