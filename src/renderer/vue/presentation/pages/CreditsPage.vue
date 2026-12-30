<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { Licence } from '../../../../contract/channels';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { CREDITS, type Credit } from '../../domain/credits/credits';
import { useApi } from '../../application/useApi';
import { useToast } from '../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();

const report = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

const line = (credit: Credit): string =>
    t('credits.line', { author: t(`credits.author.${credit.id}`), licence: t(`credits.licenceName.${credit.licence}`) });

function openLicence(url: string): void {
    api.act('open-external', { url }).catch(report);
}

function openBundled(which: Licence): void {
    api.act('open-licences', { which }).catch(report);
}
</script>

<template>
    <div class="credits">
        <PageHeader :title="t('credits.title')" :lede="t('credits.lede')" />
        <ul class="credits__list" :aria-label="t('credits.list')">
            <li v-for="credit in CREDITS" :key="credit.id" class="credits__item">
                <div class="credits__text">
                    <span class="credits__name">{{ credit.name }}</span>
                    <span class="credits__author">{{ line(credit) }}</span>
                </div>
                <div class="credits__actions">
                    <BaseButton v-if="credit.bundled.length === 0" size="compact" @click="openLicence(credit.url)">
                        {{ t('credits.licence') }}
                    </BaseButton>
                    <BaseButton v-for="which in credit.bundled" :key="which" size="compact" @click="openBundled(which)">
                        {{ t(`credits.${which}`) }}
                    </BaseButton>
                </div>
            </li>
        </ul>
        <p class="credits__closing">{{ t('credits.handmade') }}</p>
    </div>
</template>

<style scoped>
.credits {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    max-width: 44rem;
}

.credits__list {
    display: flex;
    flex-direction: column;
}

.credits__item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    min-height: var(--row-min);
    padding: var(--space-3) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.credits__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.credits__name {
    font-weight: 600;
}

.credits__author {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.credits__actions {
    display: flex;
    gap: var(--space-2);
}

.credits__closing {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}
</style>
