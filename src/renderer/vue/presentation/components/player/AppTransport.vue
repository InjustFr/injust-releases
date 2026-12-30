<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { X } from '@lucide/vue';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import IconButton from '../ui/IconButton.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';
import RowMenu from '../ui/RowMenu.vue';
import PlayDisc, { type DiscState } from '../files/PlayDisc.vue';
import { clock, type Slot } from '../../../domain/player/loudness';
import { linkTitle } from '../../../domain/files/fileActions';
import type { MenuEntry } from '../../../domain/ui/menu';
import { isTyping } from '../../ui/roving';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePlayer, type Loaded } from '../../../application/usePlayer';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const player = usePlayer();

const root = ref<HTMLElement | null>(null);
const state = player.state;
const current = player.current;
const visible = computed(() => state.slots.A !== null || state.slots.B !== null);
const comparing = computed(() => state.slots.A !== null && state.slots.B !== null);

const label = (loaded: Loaded | null): string => {
    if (loaded === null) {
        return '';
    }
    const parts = linkTitle({
        label: loaded.link.label ?? null,
        kind: loaded.link.kind ?? 'other',
        version: loaded.link.version ?? null,
        name: loaded.link.name,
    });
    return typeof parts === 'string' ? parts : t(parts.key, { n: parts.n });
};

const disc = computed<DiscState>(() => (state.loading ? 'loading' : state.playing ? 'playing' : 'final'));
const discLabel = computed(() => (state.playing ? t('player.pause') : t('player.play')));
const position = computed(() => clock(state.position));
const total = computed(() => clock(state.duration));
const slider = computed({
    get: () => [Math.min(state.position, state.duration)],
    set: (value: number[]) => {
        const next = value[0];
        if (next !== undefined) {
            player.seek(next);
        }
    },
});

const matching = computed({
    get: () => state.matching,
    set: (value: boolean) => {
        void player.setMatching(value);
    },
});

const readout = computed(() => {
    if (!comparing.value || !state.matching) {
        return null;
    }
    if (state.measuring) {
        return t('player.measuring');
    }
    const match = state.match;
    if (match === null) {
        return null;
    }
    if (match.louder === null) {
        return t('player.readoutSame');
    }
    const db = format.value.number(match.db, 1);
    return match.louder === 'B' ? t('player.readoutB', { db }) : t('player.readoutA', { db });
});

const fail = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

async function openDefault(linkId: string): Promise<void> {
    try {
        await api.act('open-linked-file', { linkId });
    } catch (error) {
        fail(error);
    }
}

const menu = computed<MenuEntry[]>(() => {
    const loaded = current.value;
    if (loaded === null) {
        return [];
    }
    const entries: MenuEntry[] = [];
    if (loaded.link.openable !== false) {
        entries.push({ id: 'open-file', label: t('common.openDefault'), run: () => void openDefault(loaded.link.id) });
    }
    entries.push({
        id: 'show-in-finder',
        label: t('common.showInFinder'),
        run: () => {
            api.act('reveal-linked-file', { linkId: loaded.link.id }).catch(fail);
        },
    });
    const songId = loaded.songId ?? null;
    if (songId !== null) {
        entries.push({
            id: 'open-song',
            label: t('player.goToSong'),
            run: () => {
                void router.push(`/songs/${songId}`);
            },
        });
    }
    return entries;
});

function press(): void {
    if (state.playing) {
        player.pause();
    } else {
        void player.resume();
    }
}

function choose(value: unknown): void {
    if (value === 'A' || value === 'B') {
        void player.switchTo(value);
    }
}

watch(
    () => state.failed,
    (failed) => {
        if (failed === null) {
            return;
        }
        toast.error(t('errors.file.not_playable', { name: failed.link.name }), {
            label: t('common.openDefault'),
            run: () => openDefault(failed.link.id),
        });
    },
);

const freeTarget = (target: EventTarget | null): boolean =>
    target === document.body || (target instanceof HTMLElement && (target.id === 'main' || target === root.value));

function onKeydown(event: KeyboardEvent): void {
    if (!visible.value || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) {
        return;
    }
    if (isTyping(event.target) || !freeTarget(event.target)) {
        return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === ' ') {
        event.preventDefault();
        press();
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        event.preventDefault();
        player.skip(key === 'ArrowLeft' ? -1 : 1);
    } else if ((key === 'a' || key === 'b') && comparing.value) {
        event.preventDefault();
        void player.switchTo(key.toUpperCase() as Slot);
    }
}

let observer: ResizeObserver | null = null;

function lift(height: number): void {
    const base = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    document.documentElement.style.setProperty('--transport-lift', `${String(height / base)}rem`);
}

watch(root, (element, previous) => {
    if (previous !== null) {
        observer?.unobserve(previous);
    }
    if (element === null) {
        lift(0);
        return;
    }
    observer ??= new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry !== undefined) {
            lift(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height);
        }
    });
    observer.observe(element);
});

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
    observer?.disconnect();
    lift(0);
});
</script>

<template>
    <Transition name="transport">
        <section
            v-if="visible"
            ref="root"
            :class="['transport', { 'transport--comparing': comparing }]"
            :aria-label="t('player.label')"
            data-test="player"
            tabindex="-1"
        >
            <div class="transport__bar">
                <PlayDisc class="transport__disc" :state="disc" :label="discLabel" size="transport" @press="press" />
                <p class="transport__info">
                    <span class="transport__title">{{ current?.title ?? '' }}</span>
                    <span v-if="!comparing" class="transport__label">{{ label(current) }}</span>
                </p>
                <ToggleGroupRoot
                    v-if="comparing"
                    :model-value="state.active"
                    type="single"
                    class="transport__ab"
                    :aria-label="t('player.compareAria')"
                    @update:model-value="choose"
                >
                    <ToggleGroupItem value="A" class="transport__slot">{{
                        t('player.slotA', { label: label(state.slots.A) })
                    }}</ToggleGroupItem>
                    <ToggleGroupItem value="B" class="transport__slot">{{
                        t('player.slotB', { label: label(state.slots.B) })
                    }}</ToggleGroupItem>
                </ToggleGroupRoot>
                <div class="transport__scrub">
                    <SliderRoot
                        v-model="slider"
                        class="transport__slider"
                        :min="0"
                        :max="Math.max(state.duration, 0.1)"
                        :step="0.1"
                        :disabled="state.duration === 0"
                    >
                        <SliderTrack class="transport__track"><SliderRange class="transport__range" /></SliderTrack>
                        <SliderThumb
                            class="transport__thumb"
                            :aria-label="t('player.position')"
                            :aria-valuetext="t('player.valueText', { current: position, total })"
                        />
                    </SliderRoot>
                    <span class="transport__time tnum">{{ t('player.time', { current: position, total }) }}</span>
                </div>
                <label v-if="comparing" class="transport__match">
                    <BaseSwitch v-model="matching" />
                    <span>{{ t('player.matchLevels') }}</span>
                </label>
                <span class="transport__tools">
                    <RowMenu :items="menu" />
                    <IconButton :icon="X" :label="t('player.close')" @click="player.stop()" />
                </span>
            </div>
            <p v-if="readout !== null" class="transport__readout" role="status">{{ readout }}</p>
        </section>
    </Transition>
</template>

<style scoped>
.transport {
    z-index: var(--z-transport);
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-height: var(--transport-height);
    padding: var(--space-2) var(--page-gutter);
    border-top: var(--rule) solid var(--color-rule);
    background: var(--color-surface);
    box-shadow: var(--transport-shadow, none);
    container: transport / inline-size;
    outline: none;
}

.transport__bar {
    display: grid;
    grid-template-columns: auto auto auto minmax(8rem, 1fr) auto auto;
    grid-template-areas: 'disc info ab scrub match tools';
    align-items: center;
    gap: var(--space-3);
}

.transport__disc {
    grid-area: disc;
}

.transport__info {
    display: flex;
    grid-area: info;
    flex-direction: column;
    min-width: 0;
    max-width: 16rem;
}

.transport__title,
.transport__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.transport__title {
    font: 600 var(--text-ui) / 1.3 var(--font-sleeve);
}

.transport__label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.3 var(--font-sleeve);
}

.transport__ab {
    display: inline-flex;
    grid-area: ab;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
}

.transport__slot {
    max-width: 12rem;
    height: calc(var(--control-height-compact) - 0.25rem);
    padding: 0 var(--space-3);
    overflow: hidden;
    border: none;
    border-radius: calc(var(--radius-control) - 0.125rem);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    text-overflow: ellipsis;
    white-space: nowrap;
    transition:
        background var(--duration-overlay) var(--ease-out),
        color var(--duration-overlay) var(--ease-out);
}

.transport__slot[data-state='on'] {
    background: var(--color-ink);
    color: var(--color-on-ink);
}

.transport__scrub {
    display: flex;
    grid-area: scrub;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
}

.transport__slider {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    min-width: 4rem;
    height: 1.25rem;
    touch-action: none;
    user-select: none;
}

.transport__track {
    position: relative;
    flex: 1;
    height: 0.25rem;
    overflow: hidden;
    border-radius: 0.125rem;
    background: var(--color-subtle);
}

.transport__range {
    position: absolute;
    height: 100%;
    background: var(--color-ink);
}

.transport__thumb {
    display: block;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: var(--radius-sound);
    background: var(--color-ink);
}

.transport__time {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.transport__match {
    display: inline-flex;
    grid-area: match;
    align-items: center;
    gap: var(--space-2);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.transport__tools {
    display: inline-flex;
    grid-area: tools;
    align-items: center;
}

.transport__readout {
    padding-left: calc(2.25rem + var(--space-3));
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.transport-enter-active,
.transport-leave-active {
    transition: transform var(--duration-ui) var(--ease-out);
}

.transport-enter-from,
.transport-leave-to {
    transform: translateY(100%);
}

@container transport (max-width: 52rem) {
    .transport__bar {
        grid-template-columns: auto minmax(0, 1fr) auto auto auto;
        grid-template-areas:
            'scrub scrub scrub scrub scrub'
            'disc info ab match tools';
        row-gap: var(--space-2);
    }

    .transport__info {
        max-width: none;
    }

    .transport--comparing .transport__info {
        visibility: hidden;
    }

    .transport__readout {
        padding-left: 0;
    }
}

@media (max-width: 63.99rem) {
    .transport {
        padding-inline: var(--page-gutter-narrow);
    }
}

@media (prefers-color-scheme: dark) {
    .transport {
        --transport-shadow: var(--shadow-overlay);
    }
}
</style>
