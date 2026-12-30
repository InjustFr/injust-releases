<script setup lang="ts">
import { ref, toRef } from 'vue';
import { trackPageTitle, type TitleInk } from '../../composables/useCompactTitle';

const props = withDefaults(defineProps<{ title: string; lede?: string | null; ink?: TitleInk | null }>(), { lede: null, ink: null });

const slots = defineSlots<{ title?: () => unknown; tabs?: () => unknown; actions?: () => unknown; lede?: () => unknown }>();

const heading = ref<HTMLElement | null>(null);
trackPageTitle(heading, toRef(props, 'title'), toRef(props, 'ink'));
</script>

<template>
    <header class="page-header">
        <h1 ref="heading" class="page-header__title">
            <slot name="title">{{ title }}</slot>
        </h1>
        <p v-if="slots.lede" class="page-header__lede"><slot name="lede" /></p>
        <p v-else-if="lede !== null" class="page-header__lede">{{ lede }}</p>
        <div v-if="slots.tabs" class="page-header__tabs"><slot name="tabs" /></div>
        <Teleport v-if="slots.actions" defer to="#strip-actions"><slot name="actions" /></Teleport>
    </header>
</template>

<style scoped>
.page-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-top: var(--space-2);
}

.page-header__title {
    font: 600 var(--text-display) / 1.05 var(--font-sleeve);
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
}

.page-header__lede {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-lede) / 1.6 var(--font-notes);
}

.page-header__tabs {
    margin-top: var(--space-3);
}

@container main (max-width: 52rem) {
    .page-header__title {
        font-size: var(--text-display-narrow);
        line-height: 1.1;
        letter-spacing: -0.015em;
    }
}
</style>
