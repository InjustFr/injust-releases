<script setup lang="ts">
import { computed } from 'vue';
import type { FileLinkView } from '../../../../../contract/views';
import { extensionOf } from '../../../domain/files/fileActions';
import { kindIcon } from '../../files/kindIcon';

const props = defineProps<{ file: Pick<FileLinkView, 'kind' | 'fileType' | 'missing' | 'name' | 'isDirectory'> }>();

const icon = computed(() => kindIcon(props.file));
const extension = computed(() => {
    const value = props.file.isDirectory ? '' : extensionOf(props.file.name);
    return value === '' ? '' : `.${value}`;
});
</script>

<template>
    <span :class="['file-tile', { 'file-tile--missing': file.missing }]" aria-hidden="true">
        <component :is="icon" class="file-tile__icon" :stroke-width="1.75" />
        <span v-if="extension !== ''" class="file-tile__extension">{{ extension }}</span>
    </span>
</template>

<style scoped>
.file-tile {
    display: inline-flex;
    flex-direction: column;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: 0.0625rem;
    width: 2rem;
    height: 2rem;
    overflow: hidden;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-print);
    color: var(--color-ink);
}

.file-tile--missing {
    border-style: dashed;
    border-color: var(--color-missing-mark);
    color: var(--color-missing);
}

.file-tile__icon {
    width: 0.875rem;
    height: 0.875rem;
}

.file-tile__extension {
    max-width: 100%;
    font: 500 0.625rem / 1 var(--font-sleeve);
    white-space: nowrap;
}
</style>
