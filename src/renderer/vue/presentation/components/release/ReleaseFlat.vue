<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, SongSummaryView } from '../../../../../contract/views';
import CropMarks from '../ui/CropMarks.vue';
import SleeveBack from './SleeveBack.vue';
import SleeveFront from './SleeveFront.vue';
import SleeveSpine from './SleeveSpine.vue';
import { artworkState } from '../../../domain/releases/facts';

const props = withDefaults(
    defineProps<{ release: ReleaseDetailView; songs?: readonly SongSummaryView[]; editable?: boolean; pressed?: boolean }>(),
    {
        songs: () => [],
        editable: false,
        pressed: false,
    },
);

const emit = defineEmits<{
    link: [];
    locate: [linkId: string];
    open: [linkId: string];
    drop: [paths: string[]];
    size: [size: { width: number; height: number }];
}>();

const { t } = useI18n();
const artwork = computed(() => artworkState(props.release));
</script>

<template>
    <figure class="release-flat" data-test="flat" :aria-label="t('release.flat.aria', { title: release.title })">
        <div class="release-flat__sheet">
            <SleeveBack class="release-flat__back" :release="release" :songs="songs" :editable="editable" :pressed="pressed" />
            <SleeveSpine class="release-flat__spine" :title="release.title" />
            <div class="release-flat__front">
                <SleeveFront
                    :state="artwork"
                    :title="release.title"
                    :pressed="pressed"
                    @link="emit('link')"
                    @locate="emit('locate', $event)"
                    @open="emit('open', $event)"
                    @drop="emit('drop', $event)"
                    @size="emit('size', $event)"
                />
                <CropMarks :corners="['top-right', 'bottom-right']" />
            </div>
            <CropMarks :corners="['top-left', 'bottom-left']" />
        </div>
    </figure>
</template>

<style scoped>
.release-flat {
    display: inline-block;
    width: fit-content;
    max-width: 100%;
    margin: 0;
    padding: var(--space-5);
    border-radius: var(--radius-print);
    background: var(--color-band);
}

.release-flat__sheet {
    position: relative;
    display: grid;
    grid-template-columns: var(--sleeve) var(--spine) var(--sleeve);
    align-items: stretch;
    min-height: var(--sleeve);
}

.release-flat__front {
    position: relative;
    align-self: start;
}

@container flat (max-width: 45.999rem) {
    .release-flat {
        display: block;
        width: auto;
    }

    .release-flat__sheet {
        grid-template-columns: minmax(18rem, 1fr) 2rem var(--sleeve-compact);
        min-height: var(--sleeve-compact);
    }
}
</style>
