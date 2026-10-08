<script setup lang="ts">
import { Pause, Play } from '@lucide/vue';
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { useI18n } from 'vue-i18n';

export type DiscState = 'idle' | 'final' | 'playing' | 'loading' | 'missing';

withDefaults(defineProps<{ state: DiscState; label: string; size?: 'row' | 'transport' }>(), { size: 'row' });

const emit = defineEmits<{ press: [] }>();

const { t } = useI18n();
</script>

<template>
    <TooltipRoot>
        <TooltipTrigger as-child>
            <button
                type="button"
                :class="['play-disc', `play-disc--${state}`, `play-disc--${size}`]"
                :aria-label="label"
                :aria-busy="state === 'loading' || undefined"
                @click="emit('press')"
            >
                <Pause v-if="state === 'playing'" class="play-disc__glyph" aria-hidden="true" />
                <Play
                    v-else-if="state !== 'missing' && state !== 'loading'"
                    class="play-disc__glyph play-disc__glyph--play"
                    aria-hidden="true"
                />
                <span v-if="state === 'loading'" class="play-disc__arc" aria-hidden="true" />
                <span v-if="state === 'loading'" class="play-disc__loading">{{ t('common.loading') }}</span>
            </button>
        </TooltipTrigger>
        <TooltipPortal>
            <TooltipContent class="play-disc__tooltip" side="bottom" :side-offset="4">{{ label }}</TooltipContent>
        </TooltipPortal>
    </TooltipRoot>
</template>

<style scoped>
.play-disc {
    --disc: 1.25rem;

    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--disc);
    height: var(--disc);
    padding: 0;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-sound);
    background: transparent;
    color: var(--color-ink);
    transition: background var(--duration-press) var(--ease-out);
}

.play-disc--transport {
    --disc: 2.25rem;
}

.play-disc:hover {
    border-color: var(--color-ink);
}

.play-disc--final,
.play-disc--playing {
    border-color: var(--color-ink);
    background: var(--color-ink);
    color: var(--color-on-ink);
}

.play-disc--missing {
    border-style: dashed;
    border-color: var(--color-missing-mark);
}

.play-disc__glyph {
    width: calc(var(--disc) / 2);
    height: calc(var(--disc) / 2);
    fill: currentColor;
    stroke-width: 0;
}

.play-disc__glyph--play {
    margin-left: calc(var(--disc) / 16);
}

.play-disc__arc {
    position: absolute;
    inset: calc(-1 * var(--rule));
    border: var(--focus-width) solid var(--color-ink);
    border-right-color: transparent;
    border-radius: var(--radius-sound);
    animation: play-disc-spin 0.8s linear infinite;
}

.play-disc__loading {
    display: none;
}

@media (prefers-reduced-motion: reduce) {
    .play-disc__arc {
        display: none;
    }

    .play-disc__loading {
        position: absolute;
        top: 50%;
        left: calc(100% + var(--space-2));
        display: block;
        padding: 0 var(--space-1);
        border-radius: var(--radius-tag);
        background: var(--color-surface);
        color: var(--color-muted);
        font: 500 var(--text-small) / 1.4 var(--font-sleeve);
        white-space: nowrap;
        transform: translateY(-50%);
        pointer-events: none;
    }
}

@keyframes play-disc-spin {
    to {
        transform: rotate(360deg);
    }
}
</style>

<style>
.play-disc__tooltip {
    z-index: var(--z-tooltip);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
