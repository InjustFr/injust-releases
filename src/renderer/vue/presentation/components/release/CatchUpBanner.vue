<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import { useReleasePage } from '../../../application/useReleasePage';

const { t } = useI18n();
const page = useReleasePage();

const count = computed(() => page.release.value?.plan.overdueCount ?? 0);
</script>

<template>
    <div class="catch-up" role="status">
        <TriangleAlert class="catch-up__icon" aria-hidden="true" />
        <p class="catch-up__text">{{ t('release.catchUp.text', { n: count }) }}</p>
        <div class="catch-up__actions">
            <BaseButton size="compact" @click="page.catchUp('done')">{{ t('release.catchUp.done') }}</BaseButton>
            <BaseButton size="compact" @click="page.catchUp('skipped')">{{ t('release.catchUp.skip') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.catch-up {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr);
    gap: var(--space-2) var(--space-3);
    max-width: 48rem;
    padding: var(--space-3) var(--space-4);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-print);
    background: var(--color-surface);
}

.catch-up__icon {
    width: 1rem;
    height: 1rem;
    margin-top: 0.25rem;
    color: var(--color-ink);
}

.catch-up__text {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.catch-up__actions {
    display: flex;
    flex-wrap: wrap;
    grid-column: 2;
    gap: var(--space-2);
}
</style>
