<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, SongResultsView } from '../../../../../contract/views';
import PageSection from '../ui/PageSection.vue';
import { SOCIAL_METRICS, socialPlatforms, SPOTIFY_METRICS } from '../../../domain/stats/figures';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';

const props = defineProps<{ results: SongResultsView; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const text = useStatText();

const day = (value: DayString | null): string => (value === null || value === '' ? '' : format.value.day(value, props.today));

const spotify = computed(() =>
    props.results.spotify.map((entry) =>
        t('stats.song.spotify', {
            period: text.periodInline(entry.period),
            day: day(entry.asOf),
            figures: text.figures(entry.metrics, SPOTIFY_METRICS),
        }),
    ),
);
const twice = computed(() => props.results.spotify.some((entry) => entry.twice));

const platforms = computed(() =>
    socialPlatforms(props.results.platforms).map((platform) => {
        const videos = t('stats.videos', { n: format.value.number(platform.posts) }, platform.posts);
        const figures = text.figures(platform.metrics, SOCIAL_METRICS[platform.source]);
        return t('stats.song.platform', {
            source: text.sourceName(platform.source),
            day: day(platform.asOf),
            figures: figures === '' ? videos : `${videos}, ${figures}`,
        });
    }),
);

const posts = computed(() =>
    props.results.posts.map((entry) => ({
        key: entry.post.key,
        title: text.postText(entry.post, props.today, false),
        figures: socialPlatforms(entry.figures)
            .map((figures) =>
                t('stats.song.postFigures', {
                    source: text.sourceName(figures.source),
                    figures: text.figures(figures.metrics, SOCIAL_METRICS[figures.source]),
                }),
            )
            .join(' '),
    })),
);
</script>

<template>
    <PageSection :title="t('stats.song.title')">
        <div class="song-results tnum">
            <p v-for="(line, index) in spotify" :key="`s${index}`" class="song-results__line">{{ line }}</p>
            <p v-if="twice" class="song-results__meta">{{ t('stats.song.twice') }}</p>
            <p v-for="(line, index) in platforms" :key="`p${index}`" class="song-results__line">{{ line }}</p>
            <p v-if="results.songOnly > 0" class="song-results__meta">
                {{ t('stats.song.songOnly', { n: format.number(results.songOnly) }, results.songOnly) }}
            </p>
            <template v-if="posts.length > 0">
                <h3 class="song-results__heading">{{ t('stats.song.posts') }}</h3>
                <ul class="song-results__posts" role="list">
                    <li v-for="post in posts" :key="post.key" class="song-results__post">
                        <span class="song-results__post-title">{{ post.title }}</span>
                        <span class="song-results__meta">{{ post.figures }}</span>
                    </li>
                </ul>
            </template>
        </div>
    </PageSection>
</template>

<style scoped>
.song-results {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.song-results__line {
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.song-results__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.song-results__heading {
    margin-top: var(--space-3);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.song-results__posts {
    display: flex;
    flex-direction: column;
}

.song-results__post {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.song-results__post-title {
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}
</style>
