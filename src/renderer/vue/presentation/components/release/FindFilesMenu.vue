<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown } from '@lucide/vue';
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { LibraryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useApi } from '../../../application/useApi';
import { useLinkSuggestions } from '../../../application/useLinkSuggestions';
import { setReturnFocus } from '../../composables/useReturnFocus';

const { t } = useI18n();
const api = useApi();
const suggestions = useLinkSuggestions();

const library = ref<LibraryView | null>(null);
const trigger = ref<{ $el: HTMLElement } | null>(null);

void api.load('show-library', {}, library).catch(() => undefined);

const roots = computed(() => (library.value?.roots ?? []).filter((root) => root.exists));

function find(rootId: string): void {
    setReturnFocus(trigger.value?.$el ?? null);
    suggestions.open(rootId);
}
</script>

<template>
    <BaseButton v-if="roots.length === 1 && roots[0] !== undefined" size="compact" @click="suggestions.open(roots[0].id)">{{
        t('importer.report.findFiles', { root: roots[0].name })
    }}</BaseButton>
    <DropdownMenuRoot v-else-if="roots.length > 1" :modal="false">
        <DropdownMenuTrigger ref="trigger" class="find-files">
            <span>{{ t('release.files.findFiles') }}</span>
            <ChevronDown class="find-files__chevron" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
            <DropdownMenuContent class="popover" :side-offset="4" align="end">
                <DropdownMenuItem v-for="root in roots" :key="root.id" class="popover__item" @select="find(root.id)">
                    {{ t('importer.report.findFiles', { root: root.name }) }}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenuPortal>
    </DropdownMenuRoot>
</template>

<style scoped>
.find-files {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-compact);
    padding: 0 var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.find-files:hover,
.find-files[data-state='open'] {
    background: var(--color-hover);
    color: var(--color-ink);
}

.find-files__chevron {
    width: 0.875rem;
    height: 0.875rem;
}
</style>
