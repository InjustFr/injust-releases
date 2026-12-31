<script setup lang="ts">
defineProps<{ text: string }>();
</script>

<template>
    <p class="today-rule" role="separator" :aria-label="text">{{ text }}</p>
</template>

<style scoped>
.today-rule {
    padding: 0.375rem 0;
    border-top: var(--rule-today) solid var(--color-ink);
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
    overflow-wrap: anywhere;
}
</style>
