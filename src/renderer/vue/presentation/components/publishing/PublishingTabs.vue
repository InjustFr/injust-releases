<script setup lang="ts">
import { TabsIndicator, TabsList, TabsTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';

defineProps<{ unsorted: number; toMatch: number }>();

const { t } = useI18n();
</script>

<template>
    <div class="publishing-tabs">
        <TabsList class="publishing-tabs__list" :aria-label="t('publishing.title')">
            <TabsTrigger value="plan" class="publishing-tabs__tab">{{ t('release.tabs.plan') }}</TabsTrigger>
            <TabsTrigger value="footage" class="publishing-tabs__tab">
                <span>{{ t('footage.tab') }}</span>
                <span v-if="unsorted > 0" class="publishing-tabs__count tnum">{{ t('footage.tabCount', { n: unsorted }, unsorted) }}</span>
            </TabsTrigger>
            <TabsTrigger value="stats" class="publishing-tabs__tab">
                <span>{{ t('stats.tab') }}</span>
                <span v-if="toMatch > 0" class="publishing-tabs__count tnum">{{ t('stats.tabCount', { n: toMatch }) }}</span>
            </TabsTrigger>
            <TabsTrigger value="series" class="publishing-tabs__tab">{{ t('series.tab') }}</TabsTrigger>
            <TabsIndicator class="visually-hidden" />
        </TabsList>
    </div>
</template>

<style scoped>
.publishing-tabs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    padding-bottom: var(--space-3);
    border-bottom: var(--rule) solid var(--color-rule);
}

.publishing-tabs__list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
}

.publishing-tabs__tab {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-2);
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-muted);
    font: 500 var(--text-ui) / var(--control-height) var(--font-sleeve);
    white-space: nowrap;
}

.publishing-tabs__tab:hover {
    background: var(--color-hover);
}

.publishing-tabs__tab[data-state='active'] {
    background: var(--color-selected);
    color: var(--color-ink);
    font-weight: 600;
}

.publishing-tabs__count {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}
</style>
