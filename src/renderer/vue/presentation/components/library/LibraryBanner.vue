<script setup lang="ts">
import { computed, ref } from 'vue';
import { FolderSearch } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { LibraryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useLibraryRoots } from '../../../application/useLibraryRoots';
import { missingRoots } from '../../../domain/library/roots';

const hidden = ref(new Set<string>());

const { t } = useI18n();
const api = useApi();
const format = useDayFormat();
const roots = useLibraryRoots();

const library = ref<LibraryView | null>(null);
void api.load('show-library', {}, library).catch(() => undefined);

const missing = computed(() => missingRoots(library.value?.roots ?? []).filter((root) => !hidden.value.has(root.id)));

function hide(): void {
    hidden.value = new Set([...hidden.value, ...missing.value.map((root) => root.id)]);
}
</script>

<template>
    <div v-if="missing.length > 0" class="library-banner" role="status">
        <FolderSearch class="library-banner__icon" aria-hidden="true" />
        <div class="library-banner__lines">
            <div v-for="root in missing" :key="root.id" class="library-banner__line">
                <p class="library-banner__text">
                    {{ t('library.banner', { name: root.name, path: root.displayPath, n: format.number(root.linkCount) }, root.linkCount) }}
                </p>
                <BaseButton size="compact" @click="roots.relocate(root)">{{ t('library.locateFolder') }}</BaseButton>
            </div>
        </div>
        <BaseButton variant="ghost" size="compact" @click="hide">{{ t('library.bannerHide') }}</BaseButton>
    </div>
</template>

<style scoped>
.library-banner {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-3) var(--page-gutter);
    border-bottom: var(--rule) solid var(--color-rule);
    background: var(--color-surface);
}

.library-banner__icon {
    flex-shrink: 0;
    width: 1.125rem;
    height: 1.125rem;
    margin-top: 0.375rem;
    color: var(--color-missing-mark);
}

.library-banner__lines {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
}

.library-banner__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
}

.library-banner__text {
    min-width: 0;
    max-width: var(--measure);
}
</style>
