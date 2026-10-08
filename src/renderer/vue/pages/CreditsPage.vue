<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { Licence } from '../../../contract/channels';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useApi } from '../composables/useApi';
import { useToast } from '../composables/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();

interface Credit {
    name: string;
    author: string;
    licenceUrl: string | null;
    bundled: readonly Licence[];
}

const OFL = 'https://opensource.org/license/ofl-1-1';
const MIT = 'https://opensource.org/license/mit';

const CREDITS: readonly Credit[] = [
    { name: 'Jost', author: 'The Jost Project Authors (Owen Earl), SIL Open Font License 1.1', licenceUrl: OFL, bundled: [] },
    { name: 'Literata', author: 'The Literata Project Authors (TypeTogether), SIL Open Font License 1.1', licenceUrl: OFL, bundled: [] },
    { name: 'Lucide', author: 'Lucide contributors, ISC', licenceUrl: 'https://lucide.dev/license', bundled: [] },
    { name: 'Reka UI', author: 'MIT', licenceUrl: MIT, bundled: [] },
    { name: 'Vue, Vue Router, Vue I18n', author: 'MIT', licenceUrl: MIT, bundled: [] },
    { name: 'vue-draggable-plus, SortableJS', author: 'MIT', licenceUrl: MIT, bundled: [] },
    { name: 'valibot, ulid', author: 'MIT', licenceUrl: MIT, bundled: [] },
    { name: 'Electron', author: 'MIT', licenceUrl: null, bundled: ['electron', 'chromium'] },
    { name: 'Node.js', author: 'MIT', licenceUrl: MIT, bundled: [] },
    { name: 'SQLite', author: 'Public domain', licenceUrl: 'https://sqlite.org/copyright.html', bundled: [] },
];

const report = (error: unknown): void => {
    toast.error(error instanceof Error ? error.message : t('common.unexpected'));
};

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
        <ul class="credits__list">
            <li v-for="credit in CREDITS" :key="credit.name" class="credits__item">
                <div class="credits__text">
                    <span class="credits__name">{{ credit.name }}</span>
                    <span class="credits__author">{{ credit.author }}</span>
                </div>
                <div class="credits__actions">
                    <BaseButton v-if="credit.licenceUrl !== null" size="compact" @click="openLicence(credit.licenceUrl)">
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
