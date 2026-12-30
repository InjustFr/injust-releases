<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { HOW_TO_KEYS } from '../../../domain/stats/howTo';

const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();
</script>

<template>
    <CollapsibleRoot v-model:open="open" class="how-to">
        <CollapsibleTrigger class="how-to__trigger">
            <ChevronRight class="how-to__chevron" aria-hidden="true" />{{ t('stats.howTo.title') }}
        </CollapsibleTrigger>
        <CollapsibleContent class="how-to__content">
            <p v-for="key in HOW_TO_KEYS" :key="key" class="how-to__text">{{ t(key) }}</p>
        </CollapsibleContent>
    </CollapsibleRoot>
</template>

<style scoped>
.how-to {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.how-to__trigger {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--space-1);
    min-height: var(--control-height-compact);
    padding: 0 var(--space-2) 0 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1.3 var(--font-sleeve);
}

.how-to__trigger:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.how-to__chevron {
    width: 1rem;
    height: 1rem;
}

.how-to__trigger[data-state='open'] .how-to__chevron {
    transform: rotate(90deg);
}

.how-to__content {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: var(--measure);
}

.how-to__text {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
