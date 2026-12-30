<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { FootageView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import EmptyState from '../ui/EmptyState.vue';
import InkedTitle from '../ui/InkedTitle.vue';
import ClipRow from './ClipRow.vue';
import BatchShoots from './BatchShoots.vue';
import FootageShoots from './FootageShoots.vue';
import { CLIP_FILTERS, clipGroups, lowerFirst, type ClipFilter, type ClipGroup } from '../../../domain/footage/groups';
import { kindPhrase, readyCounts } from '../../../domain/footage/ready';
import type { Ink } from '../../../domain/songs/ink';
import { useDayFormat } from '../../../application/useDayFormat';
import { useClipActions } from '../../../application/useClipActions';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { useSelection } from '../../composables/useSelection';

const props = defineProps<{ view: FootageView; inks: ReadonlyMap<string, Ink>; covers: ReadonlyMap<string, string | null> }>();

const { t } = useI18n();
const route = useRoute();
const format = useDayFormat();
const dialogs = useFootageDialogs();
const actions = useClipActions();

const filter = ref<ClipFilter>(rememberedFilter.value);
watch(filter, (value) => {
    rememberedFilter.value = value;
});

const active = ref<string | null>(null);

const filterOptions = computed<SelectOption<ClipFilter>[]>(() =>
    CLIP_FILTERS.map((value) => ({ value, label: t(`footage.filter.${value}`) })),
);
const groups = computed(() => clipGroups(props.view.clips, filter.value));
const visible = computed(() => groups.value.flatMap((group) => group.clips));
const focusKey = computed(() => {
    const ids = visible.value.map((clip) => clip.link.id);
    return ids.includes(active.value ?? '') ? active.value : (ids[0] ?? null);
});
const siblings = computed(() => props.view.clips.map((clip) => clip.link));
const selection = useSelection(() => visible.value.map((clip) => clip.link.id));
const chosen = computed(() => {
    const keys = new Set(selection.keys.value);
    return visible.value.filter((clip) => keys.has(clip.link.id));
});
const markable = computed(() => chosen.value.filter((clip) => clip.pickedFor === null));
const unmarkable = computed(() => chosen.value.filter((clip) => clip.usedByHand));
const empty = computed(() => props.view.clips.length === 0);

const kindName = (kind: Parameters<typeof kindPhrase>[1]): string => lowerFirst(t(`postKinds.${kind}.name`));

function readyText(group: ClipGroup): string | null {
    if (group.type !== 'song') {
        return null;
    }
    const counts = readyCounts(props.view.stock.find((entry) => entry.song.id === group.song.id));
    if (counts.length === 0) {
        return t('footage.readyNone');
    }
    const list = format.value.list(
        counts.map((entry) =>
            t('footage.kindCount', {
                n: entry.n,
                kind: kindPhrase(entry.n, entry.kind, { name: kindName, plural: (kind) => t(`postKinds.${kind}.plural`) }),
            }),
        ),
    );
    return t('footage.ready', { list });
}

const titleOf = (group: ClipGroup): string =>
    group.type === 'song' ? group.song.title : group.type === 'any' ? t('footage.anySong') : t('footage.unsorted');

const inkOf = (group: ClipGroup): Ink =>
    group.type === 'song' ? (props.inks.get(group.song.id) ?? { ink: 0, final: false }) : { ink: 0, final: false };

function moveFocus(event: KeyboardEvent): void {
    if (event.key === 'Escape' && chosen.value.length > 0) {
        event.preventDefault();
        selection.clear();
        return;
    }
    if (event.key.toLowerCase() === 'a' && event.metaKey && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
        selection.all();
        return;
    }
    const target = event.target;
    if (
        !(target instanceof HTMLElement) ||
        !target.hasAttribute('data-clip-row') ||
        (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    ) {
        return;
    }
    const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const rows = [...(container?.querySelectorAll<HTMLElement>('[data-clip-row]') ?? [])];
    const next = rows[rows.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}

async function focusClip(): Promise<void> {
    const id = route.hash.startsWith('#clip-') ? decodeURIComponent(route.hash.slice('#clip-'.length)) : null;
    if (id === null || !props.view.clips.some((clip) => clip.link.id === id)) {
        return;
    }
    if (!visible.value.some((clip) => clip.link.id === id)) {
        filter.value = 'all';
    }
    active.value = id;
    await nextTick();
    const row = document.getElementById(`clip-${id}`);
    row?.scrollIntoView({ block: 'center' });
    row?.focus({ preventScroll: true });
}

watch(
    () => [route.hash, props.view] as const,
    () => {
        void focusClip();
    },
    { immediate: true },
);
</script>

<script lang="ts">
const rememberedFilter = ref<ClipFilter>('all');
</script>

<template>
    <div class="footage-tab">
        <p class="footage-tab__lede">{{ t('footage.lede') }}</p>
        <div class="footage-tab__toolbar">
            <BaseButton :variant="empty ? 'primary' : 'secondary'" @click="dialogs.chooseTarget()">{{
                t('footage.importAction')
            }}</BaseButton>
            <label v-if="!empty" class="footage-tab__filter">
                <span class="footage-tab__filter-label">{{ t('footage.show') }}</span>
                <BaseSelect v-model="filter" :options="filterOptions" :label="t('footage.show')" />
            </label>
        </div>
        <EmptyState v-if="empty" :text="t('footage.empty')" />
        <section v-if="view.shoots.length + view.batchShoots.length > 0" class="footage-tab__section" aria-labelledby="footage-shoots">
            <h3 id="footage-shoots" class="footage-tab__heading">{{ t('footage.shoots') }}</h3>
            <BatchShoots v-if="view.batchShoots.length > 0" :shoots="view.batchShoots" :today="view.today" />
            <FootageShoots v-if="view.shoots.length > 0" :shoots="view.shoots" :today="view.today" :covers="covers" />
        </section>
        <div v-if="chosen.length > 0" class="footage-tab__bar" role="toolbar" :aria-label="t('footage.bulk.label')" data-clip-bar>
            <span class="footage-tab__count" role="status">{{ t('footage.bulk.selected', { n: chosen.length }, chosen.length) }}</span>
            <BaseButton size="compact" @click="dialogs.tag(chosen)">{{ t('footage.menu.tag') }}</BaseButton>
            <BaseButton size="compact" :disabled="markable.length === 0" @click="dialogs.markUsed(markable)">{{
                t('footage.menu.markUsed')
            }}</BaseButton>
            <BaseButton v-if="unmarkable.length > 0" size="compact" @click="actions.markUnused(unmarkable)">{{
                t('footage.menu.markUnused')
            }}</BaseButton>
            <BaseButton v-if="chosen.length < visible.length" size="compact" variant="ghost" @click="selection.all()">{{
                t('common.selectAll')
            }}</BaseButton>
            <BaseButton size="compact" variant="ghost" @click="selection.clear()">{{ t('common.selectNone') }}</BaseButton>
        </div>
        <div v-if="!empty" class="footage-tab__groups" @keydown="moveFocus">
            <p v-if="groups.length === 0" class="footage-tab__nothing">{{ t('footage.filtered') }}</p>
            <section v-for="group in groups" :key="group.key" class="footage-tab__section" :aria-label="titleOf(group)">
                <h3 class="footage-tab__heading">
                    <InkedTitle v-if="group.type === 'song'" :ink="inkOf(group).ink" :final="inkOf(group).final">{{
                        titleOf(group)
                    }}</InkedTitle>
                    <template v-else>{{ titleOf(group) }}</template>
                </h3>
                <p v-if="readyText(group) !== null" class="footage-tab__ready">{{ readyText(group) }}</p>
                <ul class="footage-tab__rows" role="list">
                    <ClipRow
                        v-for="clip in group.clips"
                        :key="clip.link.id"
                        :clip="clip"
                        :today="view.today"
                        :siblings="siblings"
                        :focusable="focusKey === clip.link.id"
                        :selected="selection.has(clip.link.id)"
                        @focused="active = clip.link.id"
                        @select="(on, range) => selection.set(clip.link.id, on, range)"
                    />
                </ul>
            </section>
        </div>
    </div>
</template>

<style scoped>
.footage-tab {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    min-width: 0;
}

.footage-tab__lede {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.footage-tab__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.footage-tab__filter {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
}

.footage-tab__filter-label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.footage-tab__bar {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
    background: var(--color-bg);
}

.footage-tab__count {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.footage-tab__groups {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.footage-tab__section {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.footage-tab__heading {
    margin-bottom: var(--space-1);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.footage-tab__ready {
    margin-bottom: var(--space-2);
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.footage-tab__rows {
    display: flex;
    flex-direction: column;
}

.footage-tab__nothing {
    color: var(--color-muted);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}
</style>
