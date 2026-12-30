<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, ReleaseSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import InkedTitle from '../ui/InkedTitle.vue';
import MarkSingleMenu from './MarkSingleMenu.vue';
import { crumbs } from '../../../domain/files/fileActions';
import { linkUrl } from '../../../domain/files/mediaUrl';
import { artworkCheck } from '../../../domain/releases/artworkCheck';
import { countdownMessage, countdownOf } from '../../../domain/releases/countdown';
import { artworkState, fitLine, folderOf, gapBefore, mastersCount, tracksLeftForSingles } from '../../../domain/releases/facts';
import { inkOf, releaseInk } from '../../../domain/songs/ink';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useImageSize } from '../../composables/useImageSize';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ release: ReleaseDetailView }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const dialogs = useReleaseDialogs();
const page = useReleasePage();

const fit = computed(() => fitLine(props.release));
const masters = computed(() => mastersCount(props.release));
const folder = computed(() => folderOf(props.release.files));
const artwork = computed(() => artworkState(props.release));
const coverUrl = computed(() => (artwork.value.kind === 'art' ? linkUrl(artwork.value.linkId) : null));
const coverSize = useImageSize(coverUrl);
const check = computed(() => (coverSize.value === null ? null : artworkCheck(coverSize.value.width, coverSize.value.height)));
const countdown = computed(() => {
    const message = countdownMessage(countdownOf(props.release), format.value.monthYear);
    return message.count === undefined ? t(message.key, message.params) : t(message.key, message.params, message.count);
});
const leftForSingles = computed(() => tracksLeftForSingles(props.release));

const fitText = computed(() => {
    const line = fit.value;
    if (line === null) {
        return null;
    }
    switch (line.kind) {
        case 'fits':
            return t(`release.fit.${line.type}`, { n: line.count, minutes: line.minutes }, line.count);
        case 'unknown':
            return `${t('release.fit.count', { n: line.count }, line.count)} ${t('release.fit.missing', { m: line.missing }, line.missing)}`;
        case 'mismatch':
            return t('warnings.type_mismatch', {
                ...line.warning.params,
                expected: t(`releases.types.${String(line.warning.params['expected'] ?? '')}`),
            });
    }
});

const singleInk = (single: ReleaseSummaryView): ReturnType<typeof inkOf> => {
    const track = props.release.tracks.find((entry) => entry.single?.id === single.id);
    return track === undefined
        ? { ink: releaseInk([], single.out), final: false }
        : { ink: single.out ? 1 : inkOf(track.song).ink, final: inkOf(track.song).final };
};

function singleWhen(single: ReleaseSummaryView): string {
    if (single.releaseOn === null) {
        return t('release.noDateYet');
    }
    const dayYear = format.value.dayYear(single.releaseOn);
    const gap = gapBefore(single.releaseOn, props.release.releaseOn);
    if (gap === null) {
        return dayYear;
    }
    return gap.kind === 'weeks'
        ? t('release.singleItem', { dayYear, weeks: gap.count })
        : t('release.singleItemDays', { dayYear, n: gap.count });
}

function showFolder(): void {
    const link = folder.value;
    if (link !== null) {
        api.act('reveal-linked-file', { linkId: link.id }).catch((error: unknown) => {
            toast.failure(error, t('common.unexpected'));
        });
    }
}

const coverName = computed(() => (artwork.value.kind === 'art' ? (artwork.value.cover?.name ?? null) : null));
</script>

<template>
    <dl class="release-facts">
        <dt class="release-facts__label">{{ t('release.facts.type') }}</dt>
        <dd class="release-facts__value">
            <span>{{ t(`releases.types.${release.type}`) }}</span>
            <span v-if="fitText !== null" class="release-facts__line">{{ fitText }}</span>
            <BaseButton v-if="fit?.kind === 'mismatch'" size="compact" class="release-facts__action" @click="dialogs.changeType(release)">{{
                t('warnings.action.changeType')
            }}</BaseButton>
        </dd>

        <dt class="release-facts__label">{{ t('release.facts.release') }}</dt>
        <dd class="release-facts__value">
            <template v-if="release.releaseOn !== null">
                <span class="tnum">{{ format.dayYear(release.releaseOn) }}</span>
                <span class="release-facts__line">{{ countdown }}</span>
                <button type="button" class="release-facts__link" @click="dialogs.reschedule(release)">
                    {{ t('release.changeReleaseDate') }}
                </button>
            </template>
            <template v-else>
                <span>{{ t('release.noDateYet') }}</span>
                <button type="button" class="release-facts__link" @click="dialogs.reschedule(release)">
                    {{ t('release.setReleaseDate') }}
                </button>
            </template>
        </dd>

        <template v-if="release.type !== 'single' && (release.singles.length > 0 || leftForSingles > 0)">
            <dt class="release-facts__label">{{ t('release.facts.singles') }}</dt>
            <dd class="release-facts__value">
                <span v-for="single in release.singles" :key="single.id" class="release-facts__single">
                    <RouterLink class="release-facts__title" :to="`/releases/${single.id}`">
                        <InkedTitle :ink="singleInk(single).ink" :final="singleInk(single).final">{{ single.title }}</InkedTitle>
                    </RouterLink>
                    <span class="release-facts__line tnum">{{ singleWhen(single) }}</span>
                </span>
                <MarkSingleMenu v-if="leftForSingles > 0" class="release-facts__action" />
            </dd>
        </template>

        <template v-if="release.parent !== null">
            <dt class="release-facts__label">{{ t('release.facts.from') }}</dt>
            <dd class="release-facts__value release-facts__value--row">
                <RouterLink class="release-facts__title" :to="`/releases/${release.parent.id}`">{{ release.parent.title }}</RouterLink>
                <button type="button" class="release-facts__link" @click="page.detach()">
                    {{ t('release.detach', { parent: release.parent.title }) }}
                </button>
            </dd>
        </template>

        <template v-if="masters.total > 0">
            <dt class="release-facts__label">{{ t('release.facts.masters') }}</dt>
            <dd class="release-facts__value tnum">{{ t('release.mastersCount', masters) }}</dd>
        </template>

        <dt class="release-facts__label">{{ t('release.facts.upc') }}</dt>
        <dd class="release-facts__value">
            <button type="button" class="release-facts__plain tnum" @click="dialogs.edit(release, 'upc')">
                {{ release.upc ?? t('release.upcNone') }}
            </button>
        </dd>

        <template v-if="folder !== null">
            <dt class="release-facts__label">{{ t('release.facts.folder') }}</dt>
            <dd class="release-facts__value">
                <span class="release-facts__path" :title="folder.displayPath">{{ crumbs(folder).join(' › ') }}</span>
                <button v-if="!folder.missing" type="button" class="release-facts__link" @click="showFolder">
                    {{ t('common.showInFinder') }}
                </button>
            </dd>
        </template>

        <template v-if="coverName !== null">
            <dt class="release-facts__label">{{ t('release.facts.artwork') }}</dt>
            <dd class="release-facts__value">
                <span class="release-facts__path">{{ coverName }}</span>
                <span v-if="check !== null" :class="['release-facts__line', { 'release-facts__line--missing': !check.ok }]">{{
                    t(check.key, { w: check.width, h: check.height })
                }}</span>
            </dd>
        </template>
    </dl>
</template>

<style scoped>
.release-facts {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: var(--space-3) var(--space-4);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.release-facts__label {
    color: var(--color-muted);
}

.release-facts__value {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.0625rem;
    min-width: 0;
}

.release-facts__value--row {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-3);
}

.release-facts__line {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.release-facts__line--missing {
    color: var(--color-missing);
}

.release-facts__single {
    display: flex;
    flex-direction: column;
    margin-bottom: var(--space-1);
}

.release-facts__title {
    color: inherit;
    text-decoration: none;
    overflow-wrap: anywhere;
}

.release-facts__title:hover,
.release-facts__link:hover,
.release-facts__plain:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.release-facts__link,
.release-facts__plain {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
    text-align: left;
}

.release-facts__plain {
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.release-facts__path {
    overflow-wrap: anywhere;
}

.release-facts__action {
    margin-top: var(--space-1);
}
</style>
