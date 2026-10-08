<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
    <div class="sleeve-spine" aria-hidden="true">
        <span class="sleeve-spine__title">{{ title }}</span>
        <span class="sleeve-spine__mark">injust</span>
    </div>
</template>

<style scoped>
.sleeve-spine {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
    min-height: 0;
    padding: var(--space-3) 0;
    overflow: hidden;
    background: var(--color-spine);
    color: var(--color-on-spine);
    font: 600 var(--text-meta) / 1 var(--font-sleeve);
    writing-mode: vertical-rl;
    text-orientation: sideways;
    user-select: none;
}

.sleeve-spine__title {
    min-height: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sleeve-spine__mark {
    flex-shrink: 0;
    font-weight: 700;
    letter-spacing: -0.02em;
}
</style>
