<script setup lang="ts">
import { computed, effectScope, ref, watch, type EffectScope } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, PromotedSongView, PromotionReviewView, SongResultsView, SongsView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import InkedTitle from '../ui/InkedTitle.vue';
import { SOCIAL_METRICS, socialPlatforms, SPOTIFY_METRICS } from '../../../domain/stats/figures';
import { inkOf, type Ink } from '../../../domain/songs/ink';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePromotionReview } from '../../../application/usePromotionReview';
import { useStatText } from '../../../application/useStatText';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const text = useStatText();
const review = usePromotionReview();
const actions = usePostActions();

const view = ref<PromotionReviewView | null>(null);
const songs = ref<SongsView | null>(null);
const busy = ref(false);
let scope: EffectScope | null = null;

const open = computed({
    get: () => review.state.open,
    set: (value: boolean) => {
        if (!value) {
            review.close();
        }
    },
});

watch(
    () => [review.state.open, review.state.releaseId] as const,
    ([isOpen, releaseId]) => {
        scope?.stop();
        scope = null;
        if (!isOpen || releaseId === null) {
            return;
        }
        view.value = null;
        scope = effectScope();
        scope.run(() => {
            void api
                .load('show-promotion-review', { releaseId }, view, (error) => {
                    toast.failure(error, t('common.unexpected'));
                    review.close();
                })
                .catch(() => undefined);
            void api.load('list-songs', {}, songs).catch(() => undefined);
        });
    },
);

const today = computed(() => songs.value?.today ?? view.value?.day ?? '');
const day = (value: DayString): string => format.value.day(value, today.value);
const inks = computed<ReadonlyMap<string, Ink>>(() => new Map((songs.value?.songs ?? []).map((song) => [song.id, inkOf(song)])));
const inkFor = (id: string): Ink => inks.value.get(id) ?? { ink: 0, final: false };

const title = computed(() =>
    view.value === null ? t('stats.review.titleBare') : t('stats.review.title', { release: view.value.release.title }),
);

const lede = computed(() => {
    const releaseOn = view.value?.release.releaseOn ?? null;
    return releaseOn === null ? null : t('stats.review.lede', { day: day(releaseOn) });
});

const coverage = computed(() => {
    const current = view.value;
    if (current === null) {
        return '';
    }
    const known = current.coverage.flatMap((entry) =>
        entry.covers && entry.asOf !== null ? [{ source: entry.source, day: entry.asOf }] : [],
    );
    const missing = current.coverage.filter((entry) => !entry.covers).map((entry) => text.sourceName(entry.source));
    const parts = [
        known.length === 0 ? null : t('stats.coverageLine', { list: text.coverageText(known, today.value) }),
        missing.length === 0 ? null : t('stats.review.notCovered', { source: format.value.list(missing) }),
    ];
    return parts.filter((part): part is string => part !== null).join(' ');
});

const stepOpen = computed(() => {
    const step = view.value?.reviewStep ?? null;
    return step !== null && step.status !== 'done' && step.status !== 'skipped';
});

function stateLine(promotion: PromotedSongView): string {
    if ((promotion.state === 'active' || promotion.state === 'waiting') && promotion.since !== null) {
        return t('stats.review.since', { day: day(promotion.since) });
    }
    if (promotion.state === 'stopped' && promotion.stoppedOn !== null) {
        return t('stats.review.stopped', { day: day(promotion.stoppedOn) });
    }
    return t('stats.review.notInRotation');
}

const inRotation = (promotion: PromotedSongView): boolean => promotion.state === 'active' || promotion.state === 'waiting';

function platformLines(results: SongResultsView): string[] {
    return socialPlatforms(results.platforms).map((platform) => {
        const videos = t('stats.videos', { n: format.value.number(platform.posts) }, platform.posts);
        const figures = text.figures(platform.metrics, SOCIAL_METRICS[platform.source]);
        return t('stats.review.videos', {
            source: text.sourceName(platform.source),
            figures: figures === '' ? videos : `${videos}, ${figures}`,
        });
    });
}

function spotifyLine(results: SongResultsView): string {
    const month = results.spotify.find((entry) => entry.period === '28day');
    return month === undefined
        ? t('stats.review.noSpotify')
        : t('stats.review.spotifyLine', { figures: t('stats.review.spotify', { figures: text.figures(month.metrics, SPOTIFY_METRICS) }) });
}

async function keep(promotion: PromotedSongView): Promise<void> {
    if (busy.value) {
        return;
    }
    busy.value = true;
    try {
        await actions.promote(promotion.song.id, promotion.song.title, today.value);
    } catch (error) {
        actions.fail(error);
    } finally {
        busy.value = false;
    }
}

async function stop(promotion: PromotedSongView): Promise<void> {
    if (busy.value) {
        return;
    }
    busy.value = true;
    try {
        await actions.stop(promotion, today.value, today.value);
    } catch (error) {
        actions.fail(error);
    } finally {
        busy.value = false;
    }
}

const stepTitle = computed(() => t('steps.promo_checkpoint.title'));

async function tick(): Promise<void> {
    const step = view.value?.reviewStep ?? null;
    if (step === null || busy.value) {
        return;
    }
    busy.value = true;
    try {
        await api.change('set-step-status', { stepId: step.stepId, status: 'done' });
    } catch (error) {
        actions.fail(error);
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="wide" :title="title">
        <div v-if="view !== null" class="review">
            <p v-if="lede !== null" class="review__lede">{{ lede }}</p>
            <p v-if="coverage !== ''" class="review__coverage tnum">{{ coverage }}</p>
            <ul class="review__songs" role="list">
                <li v-for="entry in view.songs" :key="entry.song.id" class="review__song" :aria-label="entry.song.title">
                    <div class="review__head">
                        <RouterLink class="review__title" :to="`/songs/${entry.song.id}`" @click="review.close()">
                            <InkedTitle :ink="inkFor(entry.song.id).ink" :final="inkFor(entry.song.id).final" size="lead">{{
                                entry.song.title
                            }}</InkedTitle>
                        </RouterLink>
                        <span class="review__state tnum">{{ stateLine(entry.promotion) }}</span>
                    </div>
                    <div class="review__figures tnum">
                        <p v-for="(line, index) in platformLines(entry.results)" :key="index" class="review__line">{{ line }}</p>
                        <p v-if="entry.results.platforms.length === 0 && entry.results.spotify.length === 0" class="review__none">
                            {{ t('stats.review.noFigures') }}
                        </p>
                        <p class="review__line">{{ spotifyLine(entry.results) }}</p>
                    </div>
                    <div class="review__actions">
                        <span v-if="inRotation(entry.promotion)" class="review__kept">{{ t('stats.review.kept') }}</span>
                        <BaseButton v-else size="compact" :disabled="busy" @click="keep(entry.promotion)">{{
                            t('stats.review.keep')
                        }}</BaseButton>
                        <BaseButton v-if="inRotation(entry.promotion)" size="compact" :disabled="busy" @click="stop(entry.promotion)">{{
                            t('stats.review.stop')
                        }}</BaseButton>
                    </div>
                </li>
            </ul>
        </div>
        <p v-else class="review__lede" role="status">{{ t('common.loading') }}</p>
        <template #aside>
            <BaseButton v-if="stepOpen" :disabled="busy" @click="tick">{{ t('stats.review.tick', { step: stepTitle }) }}</BaseButton>
        </template>
        <template #footer>
            <BaseButton variant="primary" @click="open = false">{{ t('common.close') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.review {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.review__lede {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.55 var(--font-notes);
}

.review__coverage {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.review__songs {
    display: flex;
    flex-direction: column;
}

.review__song {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-4) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.review__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-1) var(--space-4);
}

.review__title {
    min-width: 0;
    overflow-wrap: anywhere;
    text-decoration: none;
}

.review__title:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.review__state {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.review__figures {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
}

.review__line {
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.review__none {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.review__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2) var(--space-3);
}

.review__kept {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
