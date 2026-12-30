<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { LibraryView } from '../../../../contract/views';
import RootRow from '../components/library/RootRow.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import PageSection from '../components/ui/PageSection.vue';
import { useApi } from '../../application/useApi';
import { useDayFormat } from '../../application/useDayFormat';
import { useImportWizard } from '../../application/useImportWizard';
import { useLibraryRoots } from '../../application/useLibraryRoots';
import { useLinkSuggestions } from '../../application/useLinkSuggestions';
import { useToast } from '../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const roots = useLibraryRoots();
const wizard = useImportWizard();
const suggestions = useLinkSuggestions();

const view = ref<LibraryView | null>(null);
void api.load('show-library', {}, view).catch((error: unknown) => {
    toast.failure(error, t('common.unexpected'));
});

const present = computed(() => (view.value?.roots ?? []).filter((root) => root.exists));
const outside = computed(() => view.value?.outsideRoots.count ?? 0);
</script>

<template>
    <div class="library-page">
        <PageHeader :title="t('library.title')" :lede="t('library.lede')" />

        <template v-if="view !== null">
            <EmptyState v-if="view.roots.length === 0" :text="t('library.empty')">
                <BaseButton variant="primary" @click="roots.add()">{{ t('library.add') }}</BaseButton>
            </EmptyState>

            <PageSection v-else :title="t('library.roots')">
                <template #actions>
                    <BaseButton size="compact" @click="roots.add()">{{ t('library.add') }}</BaseButton>
                </template>
                <ul class="library-page__roots">
                    <RootRow v-for="root in view.roots" :key="root.id" :root="root" />
                </ul>
                <p v-if="outside > 0" class="library-page__outside">
                    {{ t('library.outside', { n: format.number(outside) }, outside) }}
                </p>
            </PageSection>

            <PageSection :title="t('library.importTitle')">
                <p class="library-page__text">{{ t('library.importText') }}</p>
                <div>
                    <BaseButton variant="primary" @click="wizard.open()">{{ t('library.importButton') }}</BaseButton>
                </div>
            </PageSection>

            <PageSection :title="t('library.suggestTitle')">
                <p class="library-page__text">{{ t('library.suggestText') }}</p>
                <div v-if="present.length > 0" class="library-page__actions">
                    <BaseButton v-for="root in present" :key="root.id" @click="suggestions.open(root.id)">{{
                        t('library.lookIn', { name: root.name })
                    }}</BaseButton>
                </div>
                <p v-else class="library-page__hint">{{ t('library.suggestNoRoot') }}</p>
            </PageSection>
        </template>
    </div>
</template>

<style scoped>
.library-page {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    max-width: 60rem;
}

.library-page__roots {
    display: flex;
    flex-direction: column;
    border-top: var(--rule) solid var(--color-rule);
}

.library-page__outside,
.library-page__hint {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.library-page__text {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.library-page__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
