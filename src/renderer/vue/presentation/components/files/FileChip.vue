<script setup lang="ts">
import { computed } from 'vue';
import { Pause } from '@lucide/vue';
import type { FileLinkView } from '../../../../../contract/views';
import { middleTruncate } from '../../../domain/files/fileActions';
import { kindIcon } from '../../files/kindIcon';

const props = withDefaults(defineProps<{ file: FileLinkView; playing?: boolean; label: string }>(), { playing: false });

const emit = defineEmits<{ press: [] }>();

const NAME_MAX = 18;

const icon = computed(() => kindIcon(props.file));
const name = computed(() => middleTruncate(props.file.label ?? props.file.name, NAME_MAX));
</script>

<template>
    <button
        type="button"
        :class="['file-chip', { 'file-chip--missing': file.missing, 'file-chip--playing': playing && !file.missing }]"
        :aria-label="label"
        :title="file.displayPath"
        @click="emit('press')"
    >
        <span v-if="playing && !file.missing" class="file-chip__disc" aria-hidden="true"><Pause class="file-chip__pause" /></span>
        <component :is="icon" v-else class="file-chip__icon" :stroke-width="1.75" aria-hidden="true" />
        <span class="file-chip__name">{{ name }}</span>
    </button>
</template>

<style scoped>
.file-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    height: 1.75rem;
    padding: 0 var(--space-2);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.file-chip:hover {
    background: var(--color-hover);
}

.file-chip--missing {
    border-style: dashed;
    border-color: var(--color-missing-mark);
}

.file-chip--missing .file-chip__icon {
    color: var(--color-missing);
}

.file-chip--playing {
    border-color: var(--color-ink);
}

.file-chip__icon {
    flex-shrink: 0;
    width: 0.875rem;
    height: 0.875rem;
}

.file-chip__disc {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: var(--radius-sound);
    background: var(--color-ink);
    color: var(--color-on-ink);
}

.file-chip__pause {
    width: 0.5rem;
    height: 0.5rem;
    fill: currentColor;
    stroke-width: 0;
}

.file-chip__name {
    overflow: hidden;
    text-overflow: ellipsis;
}
</style>
