<script setup lang="ts">
import { X } from '@lucide/vue';
import { ToastClose, ToastDescription, ToastProvider, ToastRoot, ToastViewport } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { useToast } from '../../composables/useToast';

const { t } = useI18n();
const { toasts, dismiss } = useToast();
</script>

<template>
    <ToastProvider :label="t('ui.notifications')" swipe-direction="right">
        <ToastRoot
            v-for="toast in toasts"
            :key="toast.id"
            :duration="toast.duration"
            :type="toast.type === 'error' ? 'foreground' : 'background'"
            :class="['toast', `toast--${toast.type}`]"
            data-test="toast"
            @update:open="(open: boolean) => !open && dismiss(toast.id)"
        >
            <ToastDescription class="toast__message">{{ toast.message }}</ToastDescription>
            <ToastClose class="toast__close" :aria-label="t('ui.dismiss')"><X class="toast__close-icon" aria-hidden="true" /></ToastClose>
        </ToastRoot>
        <ToastViewport class="toast-host" />
    </ToastProvider>
</template>

<style>
.toast-host {
    position: fixed;
    right: var(--space-4);
    bottom: var(--space-4);
    z-index: var(--z-toast);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(24rem, calc(100vw - 2 * var(--space-4)));
    margin: 0;
    padding: 0;
    list-style: none;
    outline: none;
}

.toast {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-overlay);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
}

.toast--error {
    box-shadow:
        inset var(--rule-today) 0 0 var(--color-late-mark),
        var(--shadow-overlay);
}

.toast__message {
    flex: 1;
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.toast__close {
    display: inline-flex;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-muted);
}

.toast__close-icon {
    width: 1rem;
    height: 1rem;
}

.toast[data-state='open'] {
    animation: toast-in var(--duration-ui) var(--ease-out);
}

.toast[data-state='closed'] {
    animation: toast-out var(--duration-ui) var(--ease-out);
}

@keyframes toast-in {
    from {
        opacity: 0;
        transform: translateY(0.5rem);
    }
}

@keyframes toast-out {
    to {
        opacity: 0;
    }
}
</style>
