<script setup lang="ts">
defineProps<{ id?: string | undefined }>();
</script>

<template>
    <span :id="id" class="field-error" role="alert"><slot /></span>
</template>

<style scoped>
.field-error {
    display: block;
    color: var(--color-late);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
