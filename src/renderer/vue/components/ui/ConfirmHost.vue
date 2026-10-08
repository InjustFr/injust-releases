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
import BaseButton from './BaseButton.vue';
import { useConfirm } from '../../composables/useConfirm';

const { t } = useI18n();
const { state, settle } = useConfirm();

function onOpen(open: boolean): void {
    if (!open) {
        settle(false);
    }
}
</script>

<template>
    <AlertDialogRoot :open="state.open" @update:open="onOpen">
        <AlertDialogPortal>
            <AlertDialogOverlay class="modal">
                <AlertDialogContent class="modal__panel confirm">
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
