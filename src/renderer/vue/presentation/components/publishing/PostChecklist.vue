<script setup lang="ts">
import { computed, ref } from 'vue';
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { Platform } from '../../../../../contract/views';
import { checklist, type CheckItem } from '../../../domain/publishing/checklist';
import { useDayFormat } from '../../../application/useDayFormat';

const props = withDefaults(defineProps<{ platforms: readonly Platform[]; compact?: boolean }>(), { compact: false });

const { t } = useI18n();
const format = useDayFormat();
const open = ref(false);

const platformName = (platform: Platform): string => t(`publishing.platform.${platform}`);
const items = computed(() => checklist(props.platforms));

function text(item: CheckItem): string {
    if (item.key === 'publishing.check.e2') {
        return t(item.key, { first: platformName(item.first), others: format.value.list(item.others.map(platformName)) });
    }
    if (item.key === 'publishing.check.e2One') {
        return t(item.key, { first: platformName(item.first) });
    }
    return t(item.key);
}
</script>

<template>
    <CollapsibleRoot v-model:open="open" :class="['checklist', { 'checklist--compact': compact }]">
        <div class="checklist__head">
            <template v-if="compact">
                <CollapsibleTrigger class="checklist__toggle">{{ t('publishing.checklistShort', { n: items.length }) }}</CollapsibleTrigger>
            </template>
            <template v-else>
                <div>
                    <h2 class="checklist__title">{{ t('publishing.checklist') }}</h2>
                    <p class="checklist__summary">{{ t('publishing.checklistSummary', { n: items.length }) }}</p>
                </div>
                <CollapsibleTrigger class="checklist__toggle">{{ open ? t('common.hide') : t('common.show') }}</CollapsibleTrigger>
            </template>
        </div>
        <CollapsibleContent>
            <ol class="checklist__items">
                <li v-for="item in items" :key="item.key" class="checklist__item">{{ text(item) }}</li>
            </ol>
        </CollapsibleContent>
    </CollapsibleRoot>
</template>

<style scoped>
.checklist {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.checklist__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
}

.checklist__title {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.checklist__summary {
    margin-top: var(--space-1);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.checklist__toggle {
    flex-shrink: 0;
    padding: var(--space-1) var(--space-2);
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    cursor: pointer;
}

.checklist__toggle:hover {
    background: var(--color-hover);
}

.checklist--compact .checklist__toggle {
    padding-inline: 0;
    color: var(--color-muted);
}

.checklist__items {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: var(--measure);
    padding-left: var(--space-5);
    list-style: disc;
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
