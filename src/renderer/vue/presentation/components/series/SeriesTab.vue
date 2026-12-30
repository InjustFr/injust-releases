<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { SeriesListView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import EmptyState from '../ui/EmptyState.vue';
import SeriesRow from './SeriesRow.vue';
import { seriesSections } from '../../../domain/series/list';
import type { Ink } from '../../../domain/songs/ink';
import { useApi } from '../../../application/useApi';
import { useSeriesDialogs } from '../../../application/useSeriesDialogs';
import { useToast } from '../../../application/useToast';

defineProps<{ inks: ReadonlyMap<string, Ink>; covers: ReadonlyMap<string, string | null> }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const route = useRoute();
const dialogs = useSeriesDialogs();

const view = ref<SeriesListView | null>(null);
const showEnded = ref(false);

void api
    .load('show-series', {}, view, (error) => {
        toast.failure(error, t('common.unexpected'));
    })
    .catch(() => undefined);

const sections = computed(() => seriesSections(view.value?.series ?? []));
const lede = computed(() => {
    const current = view.value;
    if (current === null) {
        return '';
    }
    const rhythm = t('series.lede.rhythm', { n: current.rhythmEveryDays }, current.rhythmEveryDays);
    return current.rhythmSeries === null
        ? t('series.lede.feedsNone', { rhythm })
        : t('series.lede.feeds', { rhythm, series: current.rhythmSeries.name });
});

async function focusSeries(): Promise<void> {
    const id = route.hash.startsWith('#series-') ? decodeURIComponent(route.hash.slice('#series-'.length)) : null;
    if (id === null || view.value === null) {
        return;
    }
    if (sections.value.ended.some((series) => series.id === id)) {
        showEnded.value = true;
    }
    await nextTick();
    const row = document.querySelector<HTMLElement>(`[data-series-id="${CSS.escape(id)}"] [data-series-row]`);
    row?.scrollIntoView({ block: 'center' });
    row?.focus({ preventScroll: true });
}

watch(
    () => [route.hash, view.value !== null] as const,
    () => {
        void focusSeries();
    },
    { immediate: true },
);
</script>

<template>
    <div v-if="view !== null" class="series-tab">
        <p class="series-tab__lede">
            <span>{{ lede }}</span>
            <BaseButton size="compact" variant="ghost" @click="dialogs.chooseRhythm(view)">{{ t('series.lede.change') }}</BaseButton>
        </p>
        <EmptyState v-if="view.series.length === 0" :text="t('series.empty')">
            <BaseButton variant="primary" @click="dialogs.create()">{{ t('series.newSeries') }}</BaseButton>
        </EmptyState>
        <template v-else>
            <ul v-if="sections.live.length + sections.paused.length > 0" class="series-tab__rows" role="list">
                <SeriesRow
                    v-for="series in [...sections.live, ...sections.paused]"
                    :key="series.id"
                    :series="series"
                    :list="view"
                    :inks="inks"
                    :covers="covers"
                />
            </ul>
            <div v-if="sections.ended.length > 0" class="series-tab__ended">
                <BaseButton size="compact" variant="ghost" :aria-expanded="showEnded" @click="showEnded = !showEnded">{{
                    t('series.ended', { n: sections.ended.length }, sections.ended.length)
                }}</BaseButton>
                <ul v-if="showEnded" class="series-tab__rows" role="list">
                    <SeriesRow
                        v-for="series in sections.ended"
                        :key="series.id"
                        :series="series"
                        :list="view"
                        :inks="inks"
                        :covers="covers"
                    />
                </ul>
            </div>
        </template>
    </div>
</template>

<style scoped>
.series-tab {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    max-width: 48rem;
}

.series-tab__lede {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-3);
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.series-tab__rows {
    display: flex;
    flex-direction: column;
}

.series-tab__ended {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
}
</style>
