<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ignoreWhenUnavailable } from '../../ui/unavailableClick';

withDefaults(
    defineProps<{
        variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive';
        size?: 'default' | 'compact';
        type?: 'button' | 'submit';
        loading?: boolean;
        disabled?: boolean;
    }>(),
    { variant: 'secondary', size: 'default', type: 'button', loading: false, disabled: false },
);

const { t } = useI18n();
</script>

<template>
    <button
        :type="type"
        :class="['button', `button--${variant}`, `button--${size}`]"
        :aria-disabled="disabled || loading || undefined"
        :aria-busy="loading || undefined"
        @click.capture="ignoreWhenUnavailable"
    >
        <span v-if="loading" class="button__spinner" aria-hidden="true" />
        <span v-if="loading" class="button__loading">{{ t('common.loading') }}</span>
        <slot />
    </button>
</template>

<style scoped>
.button {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    height: var(--control-height);
    padding: 0 0.875rem;
    border: var(--rule) solid transparent;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1 var(--font-sleeve);
    white-space: nowrap;
    user-select: none;
}

.button--compact {
    height: var(--control-height-compact);
    padding: 0 var(--space-3);
    font-size: var(--text-meta);
}

.button--primary {
    border-color: var(--color-ink);
    background: var(--color-ink);
    color: var(--color-on-ink);
}

.button--primary:active:not([aria-disabled='true']) {
    background: color-mix(in oklch, var(--color-ink) 85%, var(--color-bg));
}

.button--secondary {
    border-color: var(--color-subtle);
}

.button--secondary:hover:not([aria-disabled='true']),
.button--ghost:hover:not([aria-disabled='true']) {
    background: var(--color-hover);
}

.button--secondary:active:not([aria-disabled='true']),
.button--ghost:active:not([aria-disabled='true']) {
    background: var(--color-selected);
}

.button--danger {
    border-color: var(--color-late-mark);
    color: var(--color-late);
}

.button--danger:hover:not([aria-disabled='true']) {
    background: var(--color-hover);
}

.button--destructive {
    border-color: var(--color-danger);
    background: var(--color-danger);
    color: var(--color-on-danger);
}

.button--destructive:active:not([aria-disabled='true']) {
    background: color-mix(in oklch, var(--color-danger) 85%, var(--color-bg));
}

.button[aria-disabled='true'] {
    border-color: var(--color-subtle);
    background: transparent;
    color: var(--color-muted);
}

.button--ghost[aria-disabled='true'] {
    border-color: transparent;
}

.button__spinner {
    width: 0.875rem;
    height: 0.875rem;
    border: var(--focus-width) solid currentColor;
    border-right-color: transparent;
    border-radius: var(--radius-sound);
    animation: button-spin 0.7s linear infinite;
}

.button__loading {
    display: none;
}

@media (prefers-reduced-motion: reduce) {
    .button__spinner {
        display: none;
    }

    .button__loading {
        display: inline;
    }
}

@keyframes button-spin {
    to {
        transform: rotate(360deg);
    }
}
</style>
