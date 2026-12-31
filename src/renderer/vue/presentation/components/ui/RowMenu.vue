<script setup lang="ts">
import { computed, ref } from 'vue';
import { Ellipsis } from '@lucide/vue';
import {
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuRoot,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    TooltipContent,
    TooltipPortal,
    TooltipRoot,
    TooltipTrigger,
} from 'reka-ui';
import { useI18n } from 'vue-i18n';
import { isAction, tidy, type MenuEntry, type MenuAction } from '../../../domain/ui/menu';
import { setReturnFocus } from '../../../application/useReturnFocus';

const props = withDefaults(defineProps<{ items: readonly MenuEntry[]; label?: string | null }>(), { label: null });

const { t } = useI18n();

const entries = computed(() => tidy(props.items));
const name = computed(() => props.label ?? t('common.more'));
const anchor = ref<HTMLElement | null>(null);

function choose(entry: MenuAction): void {
    setReturnFocus(anchor.value?.querySelector<HTMLElement>('.row-menu__trigger') ?? null);
    entry.run();
}
</script>

<template>
    <TooltipRoot>
        <TooltipTrigger as-child>
            <span ref="anchor" class="row-menu__anchor">
                <DropdownMenuRoot :modal="false">
                    <DropdownMenuTrigger class="row-menu__trigger" :aria-label="name">
                        <Ellipsis class="row-menu__icon" :stroke-width="1.75" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuContent class="popover row-menu" :side-offset="4" align="end">
                            <template v-for="(entry, index) in entries" :key="isAction(entry) ? entry.id : `separator-${index}`">
                                <DropdownMenuItem
                                    v-if="isAction(entry)"
                                    :class="['popover__item', 'row-menu__item', { 'row-menu__item--danger': entry.danger }]"
                                    :disabled="entry.enabled === false"
                                    @select="choose(entry)"
                                >
                                    <span>{{ entry.label }}</span>
                                    <kbd v-if="entry.keys" class="popover__hint row-menu__keys">{{ entry.keys }}</kbd>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator v-else class="row-menu__separator" />
                            </template>
                        </DropdownMenuContent>
                    </DropdownMenuPortal>
                </DropdownMenuRoot>
            </span>
        </TooltipTrigger>
        <TooltipPortal>
            <TooltipContent class="row-menu__tooltip" side="bottom" :side-offset="4">{{ t('common.more') }}</TooltipContent>
        </TooltipPortal>
    </TooltipRoot>
</template>

<style scoped>
.row-menu__anchor {
    display: inline-flex;
    flex-shrink: 0;
}

.row-menu__trigger {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-muted);
}

.row-menu__trigger:hover,
.row-menu__trigger[data-state='open'] {
    background: var(--color-hover);
    color: var(--color-ink);
}

.row-menu__icon {
    width: 1.125rem;
    height: 1.125rem;
}
</style>

<style>
.row-menu {
    min-width: 14rem;
}

.row-menu__item {
    min-height: 2rem;
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.row-menu__item--danger {
    color: var(--color-late);
}

.row-menu__keys {
    color: var(--color-muted);
    font-family: var(--font-sleeve);
}

.row-menu__item[data-highlighted] .row-menu__keys {
    color: inherit;
}

.row-menu__separator {
    height: var(--rule);
    margin: var(--space-1) var(--space-2);
    background: var(--color-rule);
}

.row-menu__tooltip {
    z-index: var(--z-tooltip);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-tag);
    background: var(--color-surface);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
