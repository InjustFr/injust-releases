<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { ConfigProvider, TooltipProvider } from 'reka-ui';
import { RouterView } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppSidebar from '../components/shell/AppSidebar.vue';
import AppTitlebar from '../components/shell/AppTitlebar.vue';
import ToastHost from '../components/ui/ToastHost.vue';
import { useRail } from '../composables/useRail';
import { useSession } from '../composables/useSession';
import { intlLocaleOf } from '../i18n/locale';

const { t } = useI18n();
const session = useSession();
const { rail, toggle } = useRail();

const cancelFileDrop = (event: DragEvent): void => {
    event.preventDefault();
};

function onKeydown(event: KeyboardEvent): void {
    if (event.metaKey && event.ctrlKey && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        toggle();
    }
}

onMounted(() => {
    window.addEventListener('dragover', cancelFileDrop);
    window.addEventListener('drop', cancelFileDrop);
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('dragover', cancelFileDrop);
    window.removeEventListener('drop', cancelFileDrop);
    window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
    <ConfigProvider :locale="intlLocaleOf(session?.language ?? 'en')">
        <TooltipProvider :delay-duration="500" :skip-delay-duration="0">
            <div :class="['shell', { 'shell--rail': rail }]">
                <a class="shell__skip" href="#main">{{ t('ui.skipToContent') }}</a>
                <AppSidebar class="shell__side" :rail="rail" />
                <AppTitlebar class="shell__strip" />
                <main id="main" class="shell__main" tabindex="-1">
                    <RouterView />
                </main>
            </div>
            <ToastHost />
        </TooltipProvider>
    </ConfigProvider>
</template>

<style scoped>
.shell {
    display: grid;
    grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
    grid-template-rows: var(--titlebar-height) auto minmax(0, 1fr) auto;
    grid-template-areas:
        'side strip'
        'side banner'
        'side main'
        'side transport';
    height: 100vh;
    overflow: hidden;
}

.shell--rail {
    grid-template-columns: var(--rail-width) minmax(0, 1fr);
}

.shell__skip {
    position: absolute;
    top: -10rem;
    left: var(--space-4);
    z-index: var(--z-toast);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
}

.shell__skip:focus {
    top: var(--space-4);
}

.shell__side {
    grid-area: side;
}

.shell__strip {
    grid-area: strip;
}

.shell__main {
    grid-area: main;
    min-width: 0;
    padding: 0 var(--page-gutter) var(--space-8);
    overflow-y: auto;
    container: main / inline-size;
    outline: none;
}

.shell__main > :deep(*) {
    max-width: var(--page-max);
}

.shell--rail .shell__main {
    padding-inline: var(--page-gutter-narrow);
}
</style>
