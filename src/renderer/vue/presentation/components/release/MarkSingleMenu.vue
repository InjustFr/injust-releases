<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDown } from '@lucide/vue';
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import InkedTitle from '../ui/InkedTitle.vue';
import { inkOf } from '../../../domain/songs/ink';
import { useReleasePage } from '../../../application/useReleasePage';

withDefaults(defineProps<{ size?: 'default' | 'compact' }>(), { size: 'compact' });

const { t } = useI18n();
const page = useReleasePage();

const tracks = computed(() => (page.release.value?.tracks ?? []).filter((track) => track.single === null));
</script>

<template>
    <DropdownMenuRoot v-if="tracks.length > 0" :modal="false">
        <DropdownMenuTrigger :class="['mark-single', `mark-single--${size}`]">
            <span>{{ t('release.markTrackSingle') }}</span>
            <ChevronDown class="mark-single__chevron" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
            <DropdownMenuContent class="popover mark-single__menu" :side-offset="4" align="start">
                <DropdownMenuItem
                    v-for="track in tracks"
                    :key="track.song.id"
                    class="popover__item mark-single__item"
                    @select="page.dialogs.promoting = track"
                >
                    <InkedTitle :ink="inkOf(track.song).ink" :final="inkOf(track.song).final">{{ track.song.title }}</InkedTitle>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenuPortal>
    </DropdownMenuRoot>
</template>

<style scoped>
.mark-single {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height);
    padding: 0 0.875rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.mark-single--compact {
    height: var(--control-height-compact);
    padding: 0 var(--space-3);
    font-size: var(--text-meta);
}

.mark-single:hover,
.mark-single[data-state='open'] {
    background: var(--color-hover);
}

.mark-single__chevron {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--color-muted);
}
</style>

<style>
.mark-single__menu {
    min-width: 14rem;
}

.mark-single__item {
    justify-content: flex-start;
    min-height: 2rem;
}

.mark-single__item[data-highlighted] .ink {
    color: inherit;
}
</style>
