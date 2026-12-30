<script setup lang="ts">
import { TabsList, TabsTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { StatsTabId } from '../../../domain/stats/tabs';

defineProps<{ tabs: readonly StatsTabId[]; toMatch: number }>();

const { t } = useI18n();
</script>

<template>
    <TabsList class="stats-tabs" :aria-label="t('stats.views.label')">
        <TabsTrigger v-for="tab in tabs" :key="tab" :value="tab" class="stats-tabs__tab">
            <span>{{ t(`stats.views.${tab}`) }}</span>
            <span v-if="tab === 'files' && toMatch > 0" class="stats-tabs__count tnum">{{ t('stats.tabCount', { n: toMatch }) }}</span>
        </TabsTrigger>
    </TabsList>
</template>

<style scoped>
.stats-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-5);
    border-bottom: var(--rule) solid var(--color-rule);
}

.stats-tabs__tab {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-1) 0;
    border: none;
    border-bottom: var(--rule-friday) solid transparent;
    background: transparent;
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
    white-space: nowrap;
}

.stats-tabs__tab:hover {
    color: var(--color-ink);
}

.stats-tabs__tab[data-state='active'] {
    border-bottom-color: var(--color-ink);
    color: var(--color-ink);
}

.stats-tabs__count {
    color: var(--color-muted);
    font-weight: 400;
}
</style>
