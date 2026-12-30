<script setup lang="ts">
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { Appearance } from '../../../../../contract/views';
import MiniFlat from './MiniFlat.vue';

defineProps<{ label: string }>();

const model = defineModel<Appearance>({ required: true });

const { t } = useI18n();

const APPEARANCES: readonly Appearance[] = ['system', 'light', 'dark'];

function choose(value: unknown): void {
    if (value === 'system' || value === 'light' || value === 'dark') {
        model.value = value;
    }
}
</script>

<template>
    <RadioGroupRoot class="appearance" :model-value="model" :aria-label="label" orientation="horizontal" @update:model-value="choose">
        <RadioGroupItem v-for="appearance in APPEARANCES" :key="appearance" :value="appearance" class="appearance__card">
            <MiniFlat class="appearance__flat" :appearance="appearance" />
            <span class="appearance__name">{{ t(`settings.appearance.${appearance}`) }}</span>
        </RadioGroupItem>
    </RadioGroupRoot>
</template>

<style scoped>
.appearance {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
}

.appearance__card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    padding: 0;
    border: none;
    background: none;
    text-align: left;
}

.appearance__flat {
    outline: var(--rule) solid var(--color-rule);
    outline-offset: 0;
}

.appearance__card[data-state='checked'] .appearance__flat {
    outline: var(--rule-friday) solid var(--color-ink);
}

.appearance__card:focus-visible {
    outline: none;
}

.appearance__card:focus-visible .appearance__flat {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.appearance__name {
    font-size: var(--text-meta);
    font-weight: 500;
}

.appearance__card[data-state='checked'] .appearance__name {
    font-weight: 600;
}
</style>
