<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import { crumbs } from '../../files/fileActions';
import { linkUrl } from '../../files/mediaUrl';
import type { ArtworkState } from '../../releases/facts';
import { useDropTarget } from '../../composables/useDropTarget';

const props = defineProps<{ state: ArtworkState; title: string }>();

const emit = defineEmits<{
    link: [];
    locate: [linkId: string];
    open: [linkId: string];
    drop: [paths: string[]];
    size: [size: { width: number; height: number }];
}>();

const { t } = useI18n();
const failed = ref(false);
const drop = useDropTarget((paths) => {
    emit('drop', paths);
});

watch(
    () => (props.state.kind === 'art' ? props.state.linkId : null),
    () => {
        failed.value = false;
    },
);

const source = computed(() => (props.state.kind === 'art' && !failed.value ? linkUrl(props.state.linkId) : null));
const folderOf = (state: Extract<ArtworkState, { kind: 'missing' }>): string => crumbs(state.link).slice(0, -1).join(' › ');

function loaded(event: Event): void {
    const image = event.target;
    if (image instanceof HTMLImageElement) {
        emit('size', { width: image.naturalWidth, height: image.naturalHeight });
    }
}
</script>

<template>
    <div
        :class="[
            'sleeve-front',
            {
                'sleeve-front--art': source !== null,
                'sleeve-front--missing': state.kind === 'missing',
                'sleeve-front--drop': drop.active.value,
            },
        ]"
        v-on="drop.on"
    >
        <img
            v-if="source !== null"
            class="sleeve-front__art"
            :src="source"
            :alt="t('release.artwork.alt', { title })"
            @load="loaded"
            @error="failed = true"
        />
        <div v-else class="sleeve-front__frame">
            <template v-if="state.kind === 'missing'">
                <p class="sleeve-front__text">{{ t('release.artwork.moved', { name: state.link.name, folder: folderOf(state) }) }}</p>
                <BaseButton size="compact" @click="emit('locate', state.link.id)">{{ t('files.locate') }}</BaseButton>
            </template>
            <template v-else-if="state.kind === 'unsupported'">
                <p class="sleeve-front__text">{{ t('release.artwork.unsupported', { name: state.link.name }) }}</p>
                <BaseButton size="compact" @click="emit('open', state.link.id)">{{ t('common.openDefault') }}</BaseButton>
            </template>
            <template v-else>
                <p class="sleeve-front__text">{{ t('release.artwork.none') }}</p>
                <BaseButton size="compact" @click="emit('link')">{{ t('release.artwork.link') }}</BaseButton>
            </template>
        </div>
        <span v-if="drop.active.value" class="sleeve-front__caption">{{ t('files.drop.artwork') }}</span>
    </div>
</template>

<style scoped>
.sleeve-front {
    position: relative;
    width: var(--sleeve);
    height: var(--sleeve);
}

.sleeve-front__art {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: var(--radius-print);
    outline: var(--rule) solid var(--color-art-edge);
    outline-offset: calc(-1 * var(--rule));
}

.sleeve-front__frame {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-3);
    width: 100%;
    height: 100%;
    padding: var(--space-5);
    border: var(--rule) dashed var(--color-subtle);
    background: var(--color-surface);
}

.sleeve-front--missing .sleeve-front__frame {
    border-color: var(--color-missing-mark);
}

.sleeve-front__text {
    color: var(--color-muted);
    font: 400 0.9375rem / 1.55 var(--font-notes);
}

.sleeve-front--missing .sleeve-front__text {
    color: var(--color-missing);
}

.sleeve-front--drop::after {
    position: absolute;
    inset: 0;
    border: var(--rule-friday) dashed var(--color-ink);
    content: '';
    pointer-events: none;
}

.sleeve-front__caption {
    position: absolute;
    bottom: var(--space-3);
    left: var(--space-3);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    pointer-events: none;
}

@container flat (max-width: 45.999rem) {
    .sleeve-front {
        width: var(--sleeve-compact);
        height: var(--sleeve-compact);
    }

    .sleeve-front__frame {
        gap: var(--space-2);
        padding: var(--space-3);
    }

    .sleeve-front__text {
        font-size: var(--notes-small);
        line-height: 1.45;
    }
}
</style>
