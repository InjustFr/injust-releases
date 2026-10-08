<script setup lang="ts">
import type { Component } from 'vue';
import { CalendarClock, Disc3, Library, Music2, Settings } from '@lucide/vue';
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';

defineProps<{ rail: boolean }>();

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
    { to: '/library', icon: Library, label: 'nav.library', keys: '⌘4' },
];
const SETTINGS: NavItem = { to: '/settings', icon: Settings, label: 'nav.settings', keys: '⌘,' };

const current = (item: NavItem): boolean => route.path === item.to || route.path.startsWith(`${item.to}/`);
const tooltip = (item: NavItem): string =>
    item.keys === null ? t(item.label) : t('ui.tooltipWithKeys', { label: t(item.label), keys: item.keys });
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
                            :aria-label="rail ? t(item.label) : undefined"
                        >
                            <component :is="item.icon" class="sidebar__icon" :stroke-width="1.75" aria-hidden="true" />
                            <span v-if="!rail" class="sidebar__label">{{ t(item.label) }}</span>
                        </RouterLink>
                    </TooltipTrigger>
                    <TooltipPortal>
                        <TooltipContent class="sidebar__tooltip" side="right" :side-offset="6">{{ tooltip(item) }}</TooltipContent>
                    </TooltipPortal>
                </TooltipRoot>
            </li>
        </ul>
        <slot />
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
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
