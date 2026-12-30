<script setup lang="ts">
import { computed } from 'vue';
import { FolderSearch } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { LibraryRootView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import RowMenu from '../ui/RowMenu.vue';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useLibraryRoots } from '../../../application/useLibraryRoots';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';

const props = defineProps<{ root: LibraryRootView }>();

const { t } = useI18n();
const format = useDayFormat();
const roots = useLibraryRoots();
const contextMenu = useContextMenu();

const count = computed(() => t('library.linked', { n: format.value.number(props.root.linkCount) }, props.root.linkCount));
const missing = computed(() =>
    props.root.missingCount > 0 ? t('library.missingCount', { n: format.value.number(props.root.missingCount) }) : null,
);

const menu = computed<MenuEntry[]>(() => [
    { id: 'change-location', label: t('library.changeLocation'), run: () => void roots.relocate(props.root) },
    ...(props.root.exists
        ? [
              {
                  id: 'show-in-finder' as const,
                  label: t('common.showInFinder'),
                  run: () => {
                      roots.show(props.root);
                  },
              },
          ]
        : []),
    {
        id: 'rename',
        label: t('library.rename'),
        run: () => {
            roots.rename(props.root);
        },
    },
    SEPARATOR,
    { id: 'remove-root', label: t('library.remove'), danger: true, run: () => void roots.remove(props.root) },
]);

const extraMenu = computed<MenuEntry[]>(() => [
    {
        id: 'rename',
        label: t('library.rename'),
        run: () => {
            roots.rename(props.root);
        },
    },
    SEPARATOR,
    { id: 'remove-root', label: t('library.remove'), danger: true, run: () => void roots.remove(props.root) },
]);
</script>

<template>
    <li :class="['root-row', { 'root-row--missing': !root.exists }]" @contextmenu="contextMenu.open($event, menu)">
        <div class="root-row__text">
            <span class="root-row__name">
                <FolderSearch v-if="!root.exists" class="root-row__icon" aria-hidden="true" />
                {{ root.name }}
            </span>
            <span class="root-row__path" :title="root.path">{{ root.displayPath }}</span>
        </div>
        <p v-if="!root.exists" class="root-row__count root-row__count--missing">
            {{ t('library.notFound', { path: root.displayPath, n: format.number(root.linkCount) }, root.linkCount) }}
        </p>
        <p v-else class="root-row__count tnum">
            {{ count }}<span v-if="missing !== null" class="root-row__missing">{{ missing }}</span>
        </p>
        <div class="root-row__actions">
            <BaseButton v-if="!root.exists" variant="primary" size="compact" @click="roots.relocate(root)">{{
                t('library.locateFolder')
            }}</BaseButton>
            <template v-else>
                <BaseButton size="compact" @click="roots.relocate(root)">{{ t('library.changeLocation') }}</BaseButton>
                <BaseButton size="compact" @click="roots.show(root)">{{ t('common.showInFinder') }}</BaseButton>
            </template>
            <RowMenu :items="extraMenu" />
        </div>
    </li>
</template>

<style scoped>
.root-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    min-height: var(--row-min);
    padding: var(--space-3) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.root-row--missing {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto;
}

.root-row__text {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    min-width: 0;
}

.root-row__name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.root-row__icon {
    width: 1rem;
    height: 1rem;
    color: var(--color-missing-mark);
}

.root-row__path {
    min-width: 0;
    overflow: hidden;
    color: var(--color-muted);
    font-size: var(--text-meta);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.root-row__count {
    color: var(--color-muted);
    font-size: var(--text-meta);
    white-space: nowrap;
}

.root-row__count--missing {
    color: var(--color-missing);
    white-space: normal;
}

.root-row__missing {
    color: var(--color-missing);
}

.root-row__actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
}

@container main (max-width: 46rem) {
    .root-row,
    .root-row--missing {
        grid-template-columns: minmax(0, 1fr);
        align-items: start;
    }

    .root-row__actions {
        justify-content: flex-start;
    }
}
</style>
