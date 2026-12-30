<script setup lang="ts">
import { computed, type Component } from 'vue';
import { CalendarClock, Clapperboard, Disc3, Library, Music2, Plus, Settings } from '@lucide/vue';
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleasesView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import IconButton from '../ui/IconButton.vue';
import ComingOutItem from './ComingOutItem.vue';
import { comingOut } from '../../../domain/releases/shelf';

const props = defineProps<{ rail: boolean; releases: ReleasesView | null; inks: ReadonlyMap<string, number> }>();
const emit = defineEmits<{ newRelease: [] }>();

const COMING_OUT_MAX = 4;

const { t } = useI18n();
const route = useRoute();

interface NavItem {
    to: string;
    icon: Component;
    label: string;
    keys: string | null;
}

const MAIN: readonly NavItem[] = [
    { to: '/next', icon: CalendarClock, label: 'nav.next', keys: '⌘1' },
    { to: '/releases', icon: Disc3, label: 'nav.releases', keys: '⌘2' },
    { to: '/songs', icon: Music2, label: 'nav.songs', keys: '⌘3' },
    { to: '/publishing', icon: Clapperboard, label: 'nav.publishing', keys: '⌘4' },
    { to: '/library', icon: Library, label: 'nav.library', keys: '⌘5' },
];
const SETTINGS: NavItem = { to: '/settings', icon: Settings, label: 'nav.settings', keys: '⌘,' };

const current = (item: NavItem): boolean => route.path === item.to || route.path.startsWith(`${item.to}/`);
const tooltip = (item: NavItem): string =>
    item.keys === null ? t(item.label) : t('ui.tooltipWithKeys', { label: t(item.label), keys: item.keys });

const lateCount = computed(() => props.releases?.overdueCount ?? 0);
const coming = computed(() => comingOut(props.releases?.releases ?? [], COMING_OUT_MAX));
const navLabel = (item: NavItem): string | undefined => {
    if (item.to === '/next' && lateCount.value > 0) {
        return `${t(item.label)}, ${t('nav.lateCountAria', { n: lateCount.value }, lateCount.value)}`;
    }
    return props.rail ? t(item.label) : undefined;
};
</script>

<template>
    <nav :class="['sidebar', { 'sidebar--rail': rail }]" :aria-label="t('ui.navigation')">
        <div class="sidebar__lights" aria-hidden="true" />
        <RouterLink v-if="!rail" to="/next" class="sidebar__wordmark">injust</RouterLink>
        <ul class="sidebar__list">
            <li v-for="item in MAIN" :key="item.to">
                <TooltipRoot :disabled="!rail">
                    <TooltipTrigger as-child>
                        <RouterLink
                            :to="item.to"
                            :class="['sidebar__item', { 'sidebar__item--current': current(item) }]"
                            :aria-current="current(item) ? 'page' : undefined"
                            :aria-label="navLabel(item)"
                        >
                            <component :is="item.icon" class="sidebar__icon" :stroke-width="1.75" aria-hidden="true" />
                            <span v-if="!rail" class="sidebar__label">{{ t(item.label) }}</span>
                            <span v-if="item.to === '/next' && lateCount > 0 && !rail" class="sidebar__late tnum" aria-hidden="true">
                                {{ t('nav.lateCount', { n: lateCount }) }}
                            </span>
                            <span v-if="item.to === '/next' && lateCount > 0 && rail" class="sidebar__dot" aria-hidden="true" />
                        </RouterLink>
                    </TooltipTrigger>
                    <TooltipPortal>
                        <TooltipContent class="sidebar__tooltip" side="right" :side-offset="6">{{ tooltip(item) }}</TooltipContent>
                    </TooltipPortal>
                </TooltipRoot>
            </li>
        </ul>
        <section
            class="sidebar__coming"
            :aria-labelledby="rail ? undefined : 'coming-out-heading'"
            :aria-label="rail ? t('nav.comingOut') : undefined"
        >
            <header v-if="!rail" class="sidebar__coming-header">
                <h2 id="coming-out-heading" class="sidebar__coming-title">{{ t('nav.comingOut') }}</h2>
                <IconButton class="sidebar__add" :icon="Plus" :label="t('nav.newRelease')" keys="⇧⌘N" @click="emit('newRelease')" />
            </header>
            <ul v-if="coming.shown.length > 0" class="sidebar__releases">
                <li v-for="release in coming.shown" :key="release.id">
                    <ComingOutItem :release="release" :ink="inks.get(release.id) ?? 0" :rail="rail" />
                </li>
            </ul>
            <RouterLink v-if="coming.more && !rail" to="/releases" class="sidebar__all">{{ t('nav.allReleases') }}</RouterLink>
            <div v-if="coming.shown.length === 0 && !rail && releases !== null" class="sidebar__nothing">
                <p class="sidebar__nothing-text">{{ t('nav.nothingScheduled') }}</p>
                <BaseButton size="compact" @click="emit('newRelease')">{{ t('nav.newRelease') }}</BaseButton>
            </div>
        </section>
        <div class="sidebar__foot">
            <TooltipRoot :disabled="!rail">
                <TooltipTrigger as-child>
                    <RouterLink
                        :to="SETTINGS.to"
                        :class="['sidebar__item', { 'sidebar__item--current': current(SETTINGS) }]"
                        :aria-current="current(SETTINGS) ? 'page' : undefined"
                        :aria-label="rail ? t(SETTINGS.label) : undefined"
                    >
                        <component :is="SETTINGS.icon" class="sidebar__icon" :stroke-width="1.75" aria-hidden="true" />
                        <span v-if="!rail" class="sidebar__label">{{ t(SETTINGS.label) }}</span>
                    </RouterLink>
                </TooltipTrigger>
                <TooltipPortal>
                    <TooltipContent class="sidebar__tooltip" side="right" :side-offset="6">{{ tooltip(SETTINGS) }}</TooltipContent>
                </TooltipPortal>
            </TooltipRoot>
        </div>
    </nav>
</template>

<style scoped>
.sidebar {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    height: 100%;
    min-height: 0;
    padding: 0 var(--space-3) var(--space-4);
    overflow-y: auto;
    border-right: var(--rule) solid var(--color-rule);
    user-select: none;
}

.sidebar__lights {
    flex-shrink: 0;
    height: 3.25rem;
    margin: 0 calc(-1 * var(--space-3));
    -webkit-app-region: drag;
}

.sidebar__wordmark {
    align-self: flex-start;
    padding: 0 var(--space-2) var(--space-3);
    font: 700 1.5rem / 1.2 var(--font-sleeve);
    letter-spacing: -0.02em;
    text-decoration: none;
}

.sidebar__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.sidebar__item {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--control-height);
    padding: 0 var(--space-2);
    border-radius: var(--radius-control);
    font-weight: 500;
    text-decoration: none;
}

.sidebar__item:hover {
    background: var(--color-hover);
}

.sidebar__item--current,
.sidebar__item--current:hover {
    background: var(--color-selected);
    font-weight: 600;
}

.sidebar__icon {
    flex-shrink: 0;
    width: 1.125rem;
    height: 1.125rem;
}

.sidebar__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sidebar__late {
    flex-shrink: 0;
    color: var(--color-late);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.sidebar__dot {
    position: absolute;
    top: 0.375rem;
    right: 0.375rem;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: var(--radius-sound);
    background: var(--color-late-mark);
}

.sidebar__coming {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-top: var(--space-5);
}

.sidebar__coming-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: var(--space-2);
}

.sidebar__coming-title {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.sidebar__coming-header :deep(.sidebar__add) {
    margin-right: calc(-1 * var(--space-1));
}

.sidebar__coming-header :deep(.sidebar__add svg) {
    width: 1rem;
    height: 1rem;
}

.sidebar__releases {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.sidebar__all {
    padding: var(--space-1) var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-decoration: none;
}

.sidebar__all:hover {
    color: var(--color-ink);
}

.sidebar__nothing {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    padding: 0 var(--space-2);
}

.sidebar__nothing-text {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.sidebar__foot {
    margin-top: auto;
    padding-top: var(--space-2);
    border-top: var(--rule) solid var(--color-rule);
}

.sidebar--rail {
    align-items: center;
    padding-inline: var(--space-2);
}

.sidebar--rail .sidebar__item {
    justify-content: center;
    width: var(--control-height);
    padding: 0;
}

.sidebar--rail .sidebar__coming {
    align-items: center;
    margin-top: var(--space-4);
    padding-top: var(--space-3);
    border-top: var(--rule) solid var(--color-rule);
}

.sidebar--rail .sidebar__foot {
    align-self: stretch;
    display: flex;
    justify-content: center;
}
</style>

<style>
.sidebar__tooltip {
    z-index: var(--z-tooltip);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
