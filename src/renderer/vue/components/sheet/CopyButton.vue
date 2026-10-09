<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { Check, Copy } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import IconButton from '../ui/IconButton.vue';
import { useToast } from '../../composables/useToast';
import { COPIED_FOR_MS, copyText } from '../../sheet/copy';

const props = withDefaults(defineProps<{ text: string | null; field: string; reason?: string | null; small?: boolean }>(), {
    reason: null,
    small: false,
});
const emit = defineEmits<{ copied: [field: string] }>();

const { t } = useI18n();
const toast = useToast();
const done = ref(false);
let timer: ReturnType<typeof setTimeout> | null = null;

async function copy(): Promise<void> {
    if (props.text === null) {
        return;
    }
    const ok = await copyText(navigator.clipboard, props.text);
    if (!ok) {
        toast.error(t('sheet.copyFailed'));
        return;
    }
    done.value = true;
    emit('copied', props.field);
    if (timer !== null) {
        clearTimeout(timer);
    }
    timer = setTimeout(() => {
        done.value = false;
    }, COPIED_FOR_MS);
}

defineExpose({ copy });

onBeforeUnmount(() => {
    if (timer !== null) {
        clearTimeout(timer);
    }
});
</script>

<template>
    <span :class="['copy-button', { 'copy-button--small': small, 'copy-button--done': done }]">
        <IconButton
            :icon="done ? Check : Copy"
            :label="text === null ? t(reason ?? 'sheet.copyNothing') : t('sheet.copyField', { field })"
            :aria-disabled="text === null ? 'true' : undefined"
            data-copy
            @click="copy"
        />
    </span>
</template>

<style scoped>
.copy-button {
    display: inline-flex;
    flex-shrink: 0;
}

.copy-button--small :deep(.icon-button) {
    width: 1.5rem;
    height: 1.5rem;
}

.copy-button--small :deep(.icon-button__icon) {
    width: 0.875rem;
    height: 0.875rem;
}

.copy-button :deep(.icon-button[aria-disabled='true']) {
    background: transparent;
    color: var(--color-subtle);
    cursor: default;
}
</style>
