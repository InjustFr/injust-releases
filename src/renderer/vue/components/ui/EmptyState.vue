<script setup lang="ts">
import EmptyProof from './EmptyProof.vue';

defineProps<{ text: string }>();

const slots = defineSlots<{ default?: () => unknown }>();
</script>

<template>
    <div class="empty-state">
        <EmptyProof />
        <p class="empty-state__text">{{ text }}</p>
        <div v-if="slots.default" class="empty-state__actions"><slot /></div>
    </div>
</template>

<style scoped>
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-4);
    max-width: 30rem;
}

.empty-state__text {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.empty-state__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
