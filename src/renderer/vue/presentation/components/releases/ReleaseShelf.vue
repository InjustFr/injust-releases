<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseSummaryView } from '../../../../../contract/views';
import ShelfItem from './ShelfItem.vue';
import type { Shelf } from '../../../domain/releases/shelf';
import { rovingTarget } from '../../ui/roving';

const props = defineProps<{
    id: string;
    title: string;
    shelf: Shelf<ReleaseSummaryView>;
    inks: ReadonlyMap<string, number>;
    today: DayString;
}>();
const emit = defineEmits<{ menu: [release: ReleaseSummaryView, event: MouseEvent] }>();

const { t } = useI18n();

const list = ref<HTMLElement | null>(null);
const active = ref(0);
const all = computed(() => [...props.shelf.coming, ...props.shelf.out]);
const height = computed(() => {
    const types = new Set(all.value.map((release) => release.type));
    return types.has('album') ? 'var(--shelf-album)' : types.has('ep') ? 'var(--shelf-ep)' : 'var(--shelf-single)';
});

function onKeydown(index: number, event: KeyboardEvent): void {
    const target = rovingTarget(event.key, index, all.value.length, 'horizontal');
    if (target === null) {
        return;
    }
    event.preventDefault();
    active.value = target;
    list.value?.querySelectorAll<HTMLElement>('.shelf-item__link')[target]?.focus();
}
</script>

<template>
    <section class="release-shelf" :aria-labelledby="id">
        <h2 :id="id" class="release-shelf__title">{{ title }}</h2>
        <ul ref="list" class="release-shelf__row" role="list" :style="{ '--shelf-height': height }">
            <ShelfItem
                v-for="(release, index) in shelf.coming"
                :key="release.id"
                :release="release"
                :ink="inks.get(release.id) ?? 0"
                :today="today"
                :focusable="index === active"
                @menu="emit('menu', release, $event)"
                @keydown="onKeydown(index, $event)"
            />
            <li v-if="shelf.todayRule" class="release-shelf__today" aria-hidden="true">
                <span class="release-shelf__today-rule" />
                <span class="release-shelf__today-label">{{ t('releases.todayMark') }}</span>
            </li>
            <ShelfItem
                v-for="(release, index) in shelf.out"
                :key="release.id"
                :release="release"
                :ink="inks.get(release.id) ?? 1"
                :today="today"
                :focusable="index + shelf.coming.length === active"
                @menu="emit('menu', release, $event)"
                @keydown="onKeydown(index + shelf.coming.length, $event)"
            />
        </ul>
    </section>
</template>

<style scoped>
.release-shelf {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.release-shelf__title {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.release-shelf__row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-6);
    padding-top: 0.75rem;
}

.release-shelf__today {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
}

.release-shelf__today-rule {
    width: var(--rule-today);
    height: var(--shelf-height);
    background: var(--color-ink);
}

.release-shelf__today-label {
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
