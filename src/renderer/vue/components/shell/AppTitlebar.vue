<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import IconButton from '../ui/IconButton.vue';
import { useCompactTitle } from '../../composables/useCompactTitle';
import InkedTitle from '../ui/InkedTitle.vue';

const { t } = useI18n();
const router = useRouter();
const { title, ink, visible } = useCompactTitle();

const position = ref(0);
const historyState = (): { back: unknown; forward: unknown } => {
    const state = window.history.state as { back?: unknown; forward?: unknown } | null;
    return { back: state?.back ?? null, forward: state?.forward ?? null };
};
const canGoBack = computed(() => position.value >= 0 && historyState().back !== null);
const canGoForward = computed(() => position.value >= 0 && historyState().forward !== null);

const stopAfterEach = router.afterEach(() => {
    position.value += 1;
});

function back(): void {
    if (canGoBack.value) {
        router.back();
    }
}

function forward(): void {
    if (canGoForward.value) {
        router.forward();
    }
}

function onKeydown(event: KeyboardEvent): void {
    if (!event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) {
        return;
    }
    if (event.key === '[') {
        event.preventDefault();
        back();
    } else if (event.key === ']') {
        event.preventDefault();
        forward();
    }
}

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    stopAfterEach();
});
</script>

<template>
    <div class="titlebar">
        <div class="titlebar__history">
            <IconButton
                class="titlebar__control"
                :icon="ChevronLeft"
                :label="t('ui.back')"
                keys="⌘["
                :disabled="!canGoBack"
                @click="back"
            />
            <IconButton
                class="titlebar__control"
                :icon="ChevronRight"
                :label="t('ui.forward')"
                keys="⌘]"
                :disabled="!canGoForward"
                @click="forward"
            />
        </div>
        <p :class="['titlebar__title', { 'titlebar__title--visible': visible && title !== null }]" :aria-hidden="!visible">
            <InkedTitle v-if="ink !== null" size="text" :ink="ink.ink" :final="ink.final">{{ title }}</InkedTitle>
            <template v-else>{{ title }}</template>
        </p>
        <div id="strip-actions" class="titlebar__actions" />
    </div>
</template>

<style scoped>
.titlebar {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    height: var(--titlebar-height);
    padding: 0 var(--page-gutter);
    -webkit-app-region: drag;
    user-select: none;
}

.titlebar__history {
    display: flex;
    gap: var(--space-1);
    margin-left: calc(-1 * var(--space-2));
}

.titlebar__control,
.titlebar__actions :deep(*) {
    -webkit-app-region: no-drag;
}

.titlebar__title {
    overflow: hidden;
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0;
    transition: opacity var(--duration-overlay) var(--ease-out);
}

.titlebar__title--visible {
    opacity: 1;
}

.titlebar__actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
}

@media (max-width: 63.99rem) {
    .titlebar {
        padding: 0 var(--page-gutter-narrow);
    }
}
</style>
