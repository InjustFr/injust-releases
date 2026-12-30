<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { Plus } from '@lucide/vue';
import {
    ComboboxAnchor,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxPortal,
    ComboboxRoot,
    ComboboxViewport,
} from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { SongSummaryView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import { newTitle, songOptions, type SongOption } from '../../../domain/releases/addSongs';
import { useOptionalReleasePage } from '../../../application/useReleasePage';

const props = defineProps<{ songs: readonly SongSummaryView[]; onRelease: ReadonlySet<string>; release: string }>();

const emit = defineEmits<{ add: [song: SongOption]; create: [title: string] }>();

const { t } = useI18n();

const active = ref(false);
const open = ref(false);
const query = ref('');
const button = ref<HTMLButtonElement | null>(null);
const anchor = ref<HTMLElement | null>(null);

const groups = computed(() => songOptions(props.songs, props.onRelease, query.value));
const created = computed(() => newTitle(query.value));

const GROUP_LABEL = {
    inProgress: 'release.combobox.inProgress',
    ideas: 'release.combobox.ideas',
    finished: 'release.combobox.finished',
} as const;

async function activate(): Promise<void> {
    active.value = true;
    await nextTick();
    anchor.value?.querySelector('input')?.focus();
    open.value = true;
}

async function deactivate(refocus: boolean): Promise<void> {
    open.value = false;
    active.value = false;
    query.value = '';
    if (refocus) {
        await nextTick();
        button.value?.focus();
    }
}

function picked(event: Event, run: () => void): void {
    event.preventDefault();
    run();
    query.value = '';
    open.value = true;
}

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && !open.value) {
        event.preventDefault();
        void deactivate(true);
    }
}

function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (
        next instanceof Node &&
        (anchor.value?.contains(next) === true || document.querySelector('.add-songs__content')?.contains(next) === true)
    ) {
        return;
    }
    if (query.value.trim() === '') {
        void deactivate(false);
    }
}

const page = useOptionalReleasePage();
if (page !== null) {
    watch(page.composeRequests, () => {
        void activate();
    });
}
</script>

<template>
    <div class="add-songs">
        <button v-if="!active" ref="button" type="button" class="add-songs__button" @click="activate">
            <Plus class="add-songs__icon" aria-hidden="true" />
            <span>{{ t('release.flat.addSongs') }}</span>
        </button>
        <ComboboxRoot
            v-else
            v-model:open="open"
            :model-value="null"
            ignore-filter
            :reset-search-term-on-blur="false"
            :reset-search-term-on-select="false"
        >
            <div ref="anchor" @focusout="onFocusOut">
                <ComboboxAnchor class="add-songs__anchor">
                    <Plus class="add-songs__icon" aria-hidden="true" />
                    <ComboboxInput
                        v-model="query"
                        class="add-songs__input"
                        :placeholder="t('release.combobox.placeholder')"
                        :aria-label="t('release.combobox.label', { release })"
                        @keydown="onKeydown"
                        @focus="open = true"
                    />
                </ComboboxAnchor>
            </div>
            <ComboboxPortal>
                <ComboboxContent
                    class="popover add-songs__content"
                    position="popper"
                    :side-offset="4"
                    align="start"
                    :avoid-collisions="true"
                    @mousedown.prevent
                >
                    <ComboboxViewport class="add-songs__viewport">
                        <ComboboxEmpty v-if="created === null" class="add-songs__empty">{{ t('release.combobox.empty') }}</ComboboxEmpty>
                        <ComboboxGroup v-for="group in groups" :key="group.group" class="add-songs__group">
                            <ComboboxLabel class="add-songs__label">{{ t(GROUP_LABEL[group.group]) }}</ComboboxLabel>
                            <ComboboxItem
                                v-for="option in group.options"
                                :key="option.id"
                                :value="`song:${option.id}`"
                                :text-value="option.title"
                                class="popover__item add-songs__item"
                                @select="picked($event, () => emit('add', option))"
                            >
                                <InkedTitle :ink="option.ink.ink" :final="option.ink.final">{{ option.title }}</InkedTitle>
                            </ComboboxItem>
                        </ComboboxGroup>
                        <ComboboxItem
                            v-if="created !== null"
                            value="new:"
                            :text-value="created"
                            class="popover__item add-songs__item add-songs__item--new"
                            @select="picked($event, () => emit('create', created ?? ''))"
                        >
                            {{ t('release.combobox.addNew', { title: created }) }}
                        </ComboboxItem>
                    </ComboboxViewport>
                </ComboboxContent>
            </ComboboxPortal>
        </ComboboxRoot>
    </div>
</template>

<style scoped>
.add-songs {
    margin-top: 0;
    padding-left: calc(1.5rem + var(--space-2));
}

.add-songs__button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--control-height-compact);
    margin-left: calc(-1 * var(--space-2));
    padding: 0 var(--space-2);
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.add-songs__button:hover {
    background: var(--color-hover);
}

.add-songs__icon {
    flex-shrink: 0;
    width: 0.875rem;
    height: 0.875rem;
}

.add-songs__anchor {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height-compact);
    margin-left: calc(-1 * var(--space-2));
    padding: 0 var(--space-2);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
}

.add-songs__anchor:focus-within {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.add-songs__input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: none;
    background: transparent;
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    outline: none;
}

.add-songs__input::placeholder {
    color: var(--color-muted);
}
</style>

<style>
.add-songs__content {
    width: max(var(--reka-combobox-trigger-width), 18rem);
    max-height: min(22rem, var(--reka-combobox-content-available-height));
    overflow-y: auto;
}

.add-songs__label {
    padding: var(--space-2) var(--space-3) var(--space-1);
    color: var(--color-muted);
    font: 500 var(--text-small) / 1.3 var(--font-sleeve);
}

.add-songs__item {
    justify-content: flex-start;
    min-height: 2rem;
    font: 400 var(--text-ui) / 1.3 var(--font-sleeve);
}

.add-songs__item[data-highlighted] .ink {
    color: inherit;
}

.add-songs__item--new {
    margin-top: var(--space-1);
    font-weight: 500;
}

.add-songs__empty {
    padding: var(--space-2) var(--space-3);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}
</style>
