<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseResultsView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import PageSection from '../ui/PageSection.vue';
import { SOCIAL_METRICS, socialPlatforms, SPOTIFY_METRICS } from '../../../domain/stats/figures';
import { sharedGroups, uncovered } from '../../../domain/stats/release';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';

const props = defineProps<{ results: ReleaseResultsView; today: DayString }>();

const { t } = useI18n();
const router = useRouter();
const format = useDayFormat();
const text = useStatText();

const day = (value: DayString): string => format.value.day(value, props.today);

const spotify = computed(() =>
    props.results.spotify.map((entry) =>
        t('stats.release.spotify', {
            period: text.periodInline(entry.period),
            day: day(entry.asOf),
            figures: text.figures(entry.metrics, SPOTIFY_METRICS),
        }),
    ),
);

const shared = computed(() =>
    sharedGroups(props.results).map((group) =>
        t('stats.release.shared', { n: group.songs.length, release: group.release.title }, group.songs.length),
    ),
);

const window = computed(() => {
    const value = props.results.window;
    if (value === null || (value.streams === null && value.followersGained === null)) {
        return null;
    }
    return t(value.covered ? 'stats.release.window' : 'stats.release.windowPartial', {
        streams: text.cell(value.streams, 'streams'),
        followers: text.cell(value.followersGained, 'followers'),
    });
});

const platforms = computed(() =>
    socialPlatforms(props.results.platforms).map((platform) => {
        const videos = t('stats.videos', { n: format.value.number(platform.posts) }, platform.posts);
        const figures = text.figures(platform.metrics, SOCIAL_METRICS[platform.source]);
        return t('stats.release.platform', {
            source: text.sourceName(platform.source),
            day: platform.asOf === null ? '' : day(platform.asOf),
            figures: figures === '' ? videos : `${videos}, ${figures}`,
        });
    }),
);

const missing = computed(() => {
    const sources = uncovered(props.results);
    return sources.length === 0 ? null : t('stats.release.notCovered', { sources: format.value.list(sources.map(text.sourceName)) });
});
</script>

<template>
    <PageSection :title="t('stats.release.title')">
        <div class="release-results tnum">
            <p v-for="(line, index) in spotify" :key="`s${index}`" class="release-results__line">{{ line }}</p>
            <p v-for="(line, index) in shared" :key="`h${index}`" class="release-results__meta">{{ line }}</p>
            <p v-if="window !== null" class="release-results__line">{{ window }}</p>
            <p v-for="(line, index) in platforms" :key="`p${index}`" class="release-results__line">{{ line }}</p>
            <p v-if="missing !== null" class="release-results__meta">{{ missing }}</p>
            <div class="release-results__actions">
                <BaseButton size="compact" @click="router.push({ path: '/publishing', query: { tab: 'stats' } })">{{
                    t('stats.release.open')
                }}</BaseButton>
            </div>
        </div>
    </PageSection>
</template>

<style scoped>
.release-results {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: 48rem;
}

.release-results__line {
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.release-results__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.release-results__actions {
    margin-top: var(--space-2);
}
</style>
