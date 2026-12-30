<script setup lang="ts">
import { computed } from 'vue';
import { ListPlus } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import { useReleasePage } from '../../../application/useReleasePage';

const { t } = useI18n();
const page = useReleasePage();

const steps = computed(() => page.release.value?.plan.templateUpdate?.steps ?? []);
const text = computed(() => {
    const first = steps.value[0];
    const step = first === undefined ? '' : page.stepTitle({ title: null, templateKey: first.templateKey });
    return t('plan.templateUpdate.banner', { n: steps.value.length, step }, steps.value.length);
});
</script>

<template>
    <div class="template-update" role="status">
        <ListPlus class="template-update__icon" aria-hidden="true" />
        <p class="template-update__text">{{ text }}</p>
        <div class="template-update__actions">
            <BaseButton size="compact" @click="page.dialogs.updatingTemplate = true">{{ t('plan.templateUpdate.review') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.template-update {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr);
    gap: var(--space-2) var(--space-3);
    max-width: 48rem;
    padding: var(--space-3) var(--space-4);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-print);
    background: var(--color-surface);
}

.template-update__icon {
    width: 1rem;
    height: 1rem;
    margin-top: 0.25rem;
    color: var(--color-ink);
}

.template-update__text {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.template-update__actions {
    display: flex;
    flex-wrap: wrap;
    grid-column: 2;
    gap: var(--space-2);
}
</style>
