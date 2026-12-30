<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, SongSummaryView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import { daysBetween } from '../../../domain/dates/days';
import { inkOf } from '../../../domain/songs/ink';
import { useDayFormat } from '../../../application/useDayFormat';

defineProps<{ songs: readonly SongSummaryView[]; ideas: number; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();

const stageName = (song: SongSummaryView): string => {
    const stage = song.currentStage;
    if (stage === null) {
        return '';
    }
    return stage.title ?? t(`stages.${stage.key ?? ''}.title`);
};

const line = (song: SongSummaryView): string =>
    song.currentStage === null
        ? ''
        : t('next.studioLine', { stage: stageName(song), position: song.currentStage.position + 1, total: song.stageCount });

const needed = (song: SongSummaryView, today: DayString): string | null => {
    const need = song.neededBy;
    if (need === null) {
        return null;
    }
    const day = format.value.day(need.day, today);
    if (!need.overdue) {
        return t('next.studioNeeded', { day, release: need.release.title });
    }
    const late = Math.max(1, daysBetween(need.day, today));
    return t('next.studioNeededLate', { day, release: need.release.title, late: t('common.daysLate', { n: late }, late) });
};
</script>

<template>
    <div class="studio">
        <p v-if="songs.length === 0" class="studio__empty">{{ t('next.empty.studio') }}</p>
        <ul v-else class="studio__list">
            <li v-for="song in songs" :key="song.id" class="studio__row">
                <RouterLink class="studio__title" :to="`/songs/${song.id}`">
                    <InkedTitle :ink="inkOf(song).ink" :final="inkOf(song).final" size="title">{{ song.title }}</InkedTitle>
                </RouterLink>
                <p class="studio__line tnum">
                    {{ line(song) }}
                    <span v-if="needed(song, today) !== null" :class="['studio__need', { 'studio__need--late': song.neededBy?.overdue }]">
                        {{ needed(song, today) }}
                    </span>
                </p>
            </li>
        </ul>
        <p v-if="ideas > 0" class="studio__ideas">
            <RouterLink class="studio__ideas-link" :to="{ path: '/songs', query: { state: 'idea' } }">{{
                t('next.ideas', { n: ideas }, ideas)
            }}</RouterLink>
        </p>
    </div>
</template>

<style scoped>
.studio {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.studio__empty {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.studio__list {
    display: flex;
    flex-direction: column;
}

.studio__row {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: var(--space-3) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.studio__row:first-child {
    padding-top: 0;
    border-top: none;
}

.studio__title {
    align-self: flex-start;
    overflow-wrap: anywhere;
    font-size: var(--text-title);
    line-height: 1.15;
    letter-spacing: -0.005em;
    text-decoration: none;
}

.studio__title:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.studio__line {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.studio__need--late {
    color: var(--color-late);
}

.studio__ideas {
    padding-top: var(--space-3);
    border-top: var(--rule) solid var(--color-rule);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.studio__ideas-link {
    text-decoration: none;
}

.studio__ideas-link:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}
</style>
