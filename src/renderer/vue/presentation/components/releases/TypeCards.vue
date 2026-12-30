<script setup lang="ts">
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { ReleaseType } from '../../../../../contract/views';

defineProps<{ label: string; describedBy?: string | undefined }>();

const model = defineModel<ReleaseType>({ required: true });

const { t } = useI18n();

const TYPES: readonly ReleaseType[] = ['single', 'ep', 'album'];
</script>

<template>
    <RadioGroupRoot v-model="model" class="type-cards" :aria-label="label" :aria-describedby="describedBy" orientation="horizontal" loop>
        <RadioGroupItem v-for="type in TYPES" :key="type" :value="type" :class="['type-cards__card', `type-cards__card--${type}`]">
            <span class="type-cards__sleeve" aria-hidden="true" />
            <span class="type-cards__name">{{ t(`releases.types.${type}`) }}</span>
            <span class="type-cards__rule">{{ t(`releases.rule.${type}`) }}</span>
        </RadioGroupItem>
    </RadioGroupRoot>
</template>

<style scoped>
.type-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
}

.type-cards__card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    padding: var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
    text-align: left;
}

.type-cards__card:hover {
    background: var(--color-hover);
}

.type-cards__card[data-state='checked'] {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--focus-width));
    background: var(--color-selected);
}

.type-cards__card:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.type-cards__sleeve {
    display: flex;
    align-items: flex-end;
    height: 3rem;
}

.type-cards__sleeve::before {
    content: '';
    display: block;
    border: var(--rule) dashed var(--color-subtle);
    background: var(--color-surface);
}

.type-cards__card--single .type-cards__sleeve::before {
    width: 1.75rem;
    height: 1.75rem;
}

.type-cards__card--ep .type-cards__sleeve::before {
    width: 2.5rem;
    height: 2.5rem;
}

.type-cards__card--album .type-cards__sleeve::before {
    width: 3rem;
    height: 3rem;
}

.type-cards__card[data-state='checked'] .type-cards__sleeve::before {
    border-style: solid;
    border-color: var(--color-ink);
    background: var(--color-ink);
}

.type-cards__name {
    font: 600 var(--text-ui) / 1.2 var(--font-sleeve);
}

.type-cards__rule {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
