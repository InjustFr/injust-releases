<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SeriesEpisodesView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import PostRow from '../publishing/PostRow.vue';
import type { Ink } from '../../../domain/songs/ink';
import { useApi } from '../../../application/useApi';
import { useToast } from '../../../application/useToast';
import { movePostFocus } from '../../publishing/postFocus';

const props = defineProps<{
    seriesId: string;
    today: string;
    inks: ReadonlyMap<string, Ink>;
    covers: ReadonlyMap<string, string | null>;
}>();

const PAST_UNFOLDED = 10;

const { t } = useI18n();
const api = useApi();
const toast = useToast();

const view = ref<SeriesEpisodesView | null>(null);
const allPast = ref(false);

void api
    .load('show-series-episodes', { seriesId: props.seriesId }, view, (error) => {
        toast.failure(error, t('common.unexpected'));
    })
    .catch(() => undefined);

const past = computed(() => (allPast.value ? (view.value?.past ?? []) : (view.value?.past.slice(0, PAST_UNFOLDED) ?? [])));
const folded = computed(() => (view.value?.past.length ?? 0) - past.value.length);
</script>

<template>
    <div v-if="view !== null" class="series-episodes" @keydown="movePostFocus">
        <p v-if="view.upcoming.length + view.past.length === 0" class="series-episodes__nothing">{{ t('series.episodes.none') }}</p>
        <template v-else>
            <section v-if="view.upcoming.length > 0" :aria-label="t('series.episodes.upcoming')">
                <h4 class="series-episodes__heading">{{ t('series.episodes.upcoming') }}</h4>
                <ul class="series-episodes__rows" role="list">
                    <PostRow
                        v-for="(post, index) in view.upcoming"
                        :key="post.key"
                        :post="post"
                        :focusable="index === 0"
                        :today="today"
                        :inks="inks"
                        :covers="covers"
                        :phase="null"
                    />
                </ul>
            </section>
            <section v-if="view.past.length > 0" :aria-label="t('series.episodes.past')">
                <h4 class="series-episodes__heading">{{ t('series.episodes.past') }}</h4>
                <ul class="series-episodes__rows" role="list">
                    <PostRow
                        v-for="(post, index) in past"
                        :key="post.key"
                        :post="post"
                        :focusable="index === 0 && view.upcoming.length === 0"
                        :today="today"
                        :inks="inks"
                        :covers="covers"
                        :phase="null"
                    />
                </ul>
                <BaseButton v-if="folded > 0" class="series-episodes__more" size="compact" variant="ghost" @click="allPast = true">{{
                    t('series.episodes.more', { n: folded }, folded)
                }}</BaseButton>
            </section>
        </template>
    </div>
</template>

<style scoped>
.series-episodes {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-2) 0 var(--space-3) var(--space-5);
}

.series-episodes__heading {
    padding-bottom: var(--space-1);
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
}

.series-episodes__rows {
    display: flex;
    flex-direction: column;
}

.series-episodes__nothing {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.series-episodes__more {
    align-self: flex-start;
    margin-top: var(--space-2);
}
</style>
