<script setup lang="ts">
defineProps<{ label: string }>();
</script>

<template>
    <div class="stat-frame" role="region" :aria-label="label" tabindex="0">
        <table class="stat-table tnum">
            <slot />
        </table>
    </div>
</template>

<style scoped>
.stat-frame {
    min-width: 0;
    max-width: 100%;
    margin: calc(-1 * (var(--focus-width) + var(--focus-offset)));
    padding: calc(var(--focus-width) + var(--focus-offset));
    overflow-x: auto;
}

.stat-table {
    border-collapse: collapse;
}

.stat-table :deep(caption) {
    padding-bottom: var(--space-2);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
}

.stat-table :deep(th),
.stat-table :deep(td) {
    padding: var(--space-2) 0 var(--space-2) var(--space-4);
    font: 400 var(--text-ui) / 1.35 var(--font-sleeve);
    text-align: right;
    vertical-align: top;
    white-space: nowrap;
}

.stat-table :deep(thead th) {
    padding-block: 0 var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    vertical-align: bottom;
}

.stat-table :deep(tbody tr) {
    border-bottom: var(--rule) solid var(--color-rule);
}

.stat-table :deep(tr > :first-child) {
    padding-left: 0;
    text-align: left;
}

.stat-table :deep(.stat-text) {
    text-align: left;
}

.stat-table :deep(tbody th) {
    min-width: 8rem;
    max-width: 18rem;
    font-weight: 500;
    white-space: normal;
    overflow-wrap: anywhere;
}

.stat-table :deep(.stat-note) {
    display: block;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
