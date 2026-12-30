<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ClipProbeView } from '../../../../../contract/views';
import { probeParts } from '../../../domain/footage/probe';

const props = withDefaults(defineProps<{ probe: ClipProbeView | null; missing?: boolean }>(), { missing: false });

const { t } = useI18n();

const text = computed(() => {
    if (props.missing) {
        return t('footage.missing');
    }
    const parts = probeParts(props.probe);
    return [parts.duration, parts.orientation === null ? null : t(`footage.orientation.${parts.orientation}`)]
        .filter((part): part is string => part !== null)
        .join(', ');
});
</script>

<template>
    <span v-if="text !== ''" :class="['clip-facts', 'tnum', { 'clip-facts--missing': missing }]">{{ text }}</span>
</template>

<style scoped>
.clip-facts {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    white-space: nowrap;
}

.clip-facts--missing {
    color: var(--color-missing);
}
</style>
