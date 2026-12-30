<script setup lang="ts">
defineProps<{ title: string }>();

const slots = defineSlots<{ default?: () => unknown; actions?: () => unknown }>();
</script>

<template>
    <section class="page-section">
        <header class="page-section__header">
            <h2 class="page-section__title">{{ title }}</h2>
            <div v-if="slots.actions" class="page-section__actions"><slot name="actions" /></div>
        </header>
        <slot />
    </section>
</template>

<style scoped>
.page-section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.page-section__header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
}

.page-section__title {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.page-section__actions {
    display: flex;
    gap: var(--space-2);
}
</style>
