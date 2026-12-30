<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import CropMarks from '../ui/CropMarks.vue';
import { linkUrl } from '../../../domain/files/mediaUrl';

export type SleeveSize = 'album' | 'ep' | 'single' | 'flat' | 'compact' | 'thumb' | 'xs';

const props = withDefaults(defineProps<{ size: SleeveSize; coverLinkId: string | null; title: string; missing?: boolean }>(), {
    missing: false,
});

const { t } = useI18n();

const failed = ref(false);
watch(
    () => props.coverLinkId,
    () => {
        failed.value = false;
    },
);

const source = computed(() => (props.coverLinkId === null || failed.value ? null : linkUrl(props.coverLinkId)));
const marked = computed(() => !['thumb', 'xs'].includes(props.size));
</script>

<template>
    <span :class="['sleeve', `sleeve--${size}`, { 'sleeve--art': source !== null, 'sleeve--missing': source === null && missing }]">
        <img v-if="source !== null" class="sleeve__art" :src="source" :alt="t('release.artwork.alt', { title })" @error="failed = true" />
        <span v-else class="sleeve__frame" aria-hidden="true"><slot /></span>
        <CropMarks v-if="source === null && marked" :small="size !== 'flat' && size !== 'compact'" />
    </span>
</template>

<style scoped>
.sleeve {
    --sleeve-size: var(--shelf-ep);

    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    width: var(--sleeve-size);
    height: var(--sleeve-size);
}

.sleeve--album {
    --sleeve-size: var(--shelf-album);
}

.sleeve--ep {
    --sleeve-size: var(--shelf-ep);
}

.sleeve--single {
    --sleeve-size: var(--shelf-single);
}

.sleeve--flat {
    --sleeve-size: var(--sleeve);
}

.sleeve--compact {
    --sleeve-size: var(--sleeve-compact);
}

.sleeve--thumb {
    --sleeve-size: var(--thumb);
}

.sleeve--xs {
    --sleeve-size: var(--thumb-small);
}

.sleeve__art {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: var(--radius-print);
    outline: var(--rule) solid var(--color-art-edge);
    outline-offset: calc(-1 * var(--rule));
}

.sleeve__frame {
    display: flex;
    flex-direction: column;
    justify-content: center;
    width: 100%;
    height: 100%;
    border: var(--rule) dashed var(--color-subtle);
    background: var(--color-surface);
}

.sleeve--missing .sleeve__frame {
    border-color: var(--color-missing-mark);
}
</style>
