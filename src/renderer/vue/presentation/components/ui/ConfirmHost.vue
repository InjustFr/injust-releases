<script setup lang="ts">
import {
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogOverlay,
    AlertDialogPortal,
    AlertDialogRoot,
    AlertDialogTitle,
} from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { watch } from 'vue';
import BaseButton from './BaseButton.vue';
import type { FocusTarget } from '../../../domain/ui/returnFocus';
import { useConfirm } from '../../../application/useConfirm';
import { takeReturnFocus } from '../../../application/useReturnFocus';

const { t } = useI18n();
const { state, settle } = useConfirm();

let returnTo: FocusTarget | null = null;

watch(
    () => state.open,
    (open) => {
        if (open) {
            returnTo = takeReturnFocus();
        }
    },
    { flush: 'sync' },
);

function onOpen(open: boolean): void {
    if (!open) {
        settle(false);
    }
}

function returnFocus(event: Event): void {
    const target = returnTo;
    returnTo = null;
    if (target?.isConnected === true) {
        event.preventDefault();
        target.focus();
    }
}
</script>

<template>
    <AlertDialogRoot :open="state.open" @update:open="onOpen">
        <AlertDialogPortal>
            <AlertDialogOverlay class="modal">
                <AlertDialogContent class="modal__panel confirm" @close-auto-focus="returnFocus">
                    <AlertDialogTitle class="modal__title">{{ state.request?.title }}</AlertDialogTitle>
                    <AlertDialogDescription v-if="state.request?.body" class="confirm__body">{{
                        state.request.body
                    }}</AlertDialogDescription>
                    <div class="modal__footer">
                        <AlertDialogCancel as-child>
                            <BaseButton>{{ t('common.cancel') }}</BaseButton>
                        </AlertDialogCancel>
                        <BaseButton :variant="state.request?.danger ? 'destructive' : 'primary'" @click="settle(true)">
                            {{ state.request?.action }}
                        </BaseButton>
                    </div>
                </AlertDialogContent>
            </AlertDialogOverlay>
        </AlertDialogPortal>
    </AlertDialogRoot>
</template>

<style>
.confirm.modal__panel {
    width: min(26rem, 100%);
}

.confirm__body {
    margin: 0;
    color: var(--color-ink);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}
</style>
