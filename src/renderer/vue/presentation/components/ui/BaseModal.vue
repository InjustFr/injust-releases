<script setup lang="ts">
import { X } from '@lucide/vue';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FocusTarget } from '../../../domain/ui/returnFocus';
import { takeReturnFocus } from '../../../application/useReturnFocus';

const props = withDefaults(
    defineProps<{ title: string; width?: 'form' | 'wide' | 'sheet' | 'flat' | 'large'; focus?: string | null; closable?: boolean }>(),
    {
        width: 'form',
        focus: null,
        closable: true,
    },
);

const open = defineModel<boolean>('open', { required: true });

let returnTo: FocusTarget | null = null;

watch(
    open,
    (value) => {
        if (value) {
            returnTo = takeReturnFocus();
        }
    },
    { immediate: true, flush: 'sync' },
);

function returnFocus(event: Event): void {
    const target = returnTo;
    returnTo = null;
    if (target?.isConnected === true) {
        event.preventDefault();
        target.focus();
    }
}

const slots = defineSlots<{ default(): unknown; footer?: () => unknown; aside?: () => unknown }>();

const { t } = useI18n();

function focusFirstField(event: Event): void {
    const panel = event.target instanceof HTMLElement ? event.target : null;
    const wanted = props.focus === null ? null : panel?.querySelector<HTMLElement>(props.focus);
    const field =
        wanted ??
        panel?.querySelector<HTMLElement>(
            '.modal__body :is(input, textarea, [role="combobox"], [role="radio"][data-state="checked"], button)',
        );
    if (field) {
        event.preventDefault();
        field.focus();
    }
}
</script>

<template>
    <DialogRoot v-model:open="open">
        <DialogPortal>
            <DialogOverlay class="modal">
                <DialogContent
                    :class="['modal__panel', `modal__panel--${width}`]"
                    :aria-describedby="undefined"
                    @open-auto-focus="focusFirstField"
                    @close-auto-focus="returnFocus"
                >
                    <header class="modal__header">
                        <DialogTitle class="modal__title">{{ title }}</DialogTitle>
                        <DialogClose v-if="closable" class="modal__close" :aria-label="t('common.close')"
                            ><X class="modal__close-icon" aria-hidden="true"
                        /></DialogClose>
                    </header>
                    <div class="modal__body"><slot /></div>
                    <footer v-if="slots.footer" class="modal__footer">
                        <div class="modal__aside"><slot name="aside" /></div>
                        <slot name="footer" />
                    </footer>
                </DialogContent>
            </DialogOverlay>
        </DialogPortal>
    </DialogRoot>
</template>

<style>
.modal {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: grid;
    place-items: center;
    padding: var(--space-5);
    overflow-y: auto;
    background: var(--color-backdrop);
}

.modal[data-state='open'] {
    animation: modal-fade var(--duration-ui) var(--ease-out);
}

.modal__panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    width: min(30rem, 100%);
    max-height: calc(100vh - 2 * var(--space-5));
    padding: var(--space-5);
    border-radius: var(--radius-overlay);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    outline: none;
}

.modal__panel--wide {
    width: min(34rem, 100%);
}

.modal__panel--sheet {
    width: min(40rem, 100%);
}

.modal__panel--flat {
    width: min(46rem, 100%);
}

.modal__panel--large {
    width: min(48rem, 100%);
}

.modal__panel[data-state='open'] {
    animation: modal-in var(--duration-ui) var(--ease-out);
}

.modal__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
}

.modal__title {
    margin: 0;
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
}

.modal__close {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    margin: calc(-1 * var(--space-1)) calc(-1 * var(--space-2)) 0 0;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-muted);
}

.modal__close:hover {
    background: var(--color-hover);
    color: var(--color-ink);
}

.modal__close-icon {
    width: 1.125rem;
    height: 1.125rem;
}

.modal__body {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: var(--space-5);
    min-height: 0;
    margin: 0 calc(-1 * var(--space-5));
    padding: 0.25rem var(--space-5);
    overflow-y: auto;
}

.modal__header,
.modal__footer {
    flex-shrink: 0;
}

.modal__footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
}

.modal__aside {
    display: flex;
    gap: var(--space-2);
    margin-right: auto;
}

@keyframes modal-fade {
    from {
        opacity: 0;
    }
}

@keyframes modal-in {
    from {
        opacity: 0;
        transform: scale(0.98);
    }
}
</style>
