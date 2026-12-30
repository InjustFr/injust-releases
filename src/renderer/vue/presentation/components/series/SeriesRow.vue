<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SeriesListView, SeriesView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import RowMenu from '../ui/RowMenu.vue';
import SeriesEpisodes from './SeriesEpisodes.vue';
import { cadenceLine, type Every } from '../../../domain/series/cadence';
import { kindNameKey } from '../../../domain/publishing/kinds';
import { videoDay } from '../../../domain/series/videos';
import { useVideoDay } from '../../../application/useVideoDay';
import { nextLine, readyLine, stateLine } from '../../../domain/series/list';
import type { Ink } from '../../../domain/songs/ink';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { useSeriesActions } from '../../../application/useSeriesActions';
import { useSeriesDialogs } from '../../../application/useSeriesDialogs';

const props = defineProps<{
    series: SeriesView;
    list: SeriesListView;
    inks: ReadonlyMap<string, Ink>;
    covers: ReadonlyMap<string, string | null>;
}>();

const { t, locale } = useI18n();
const videoText = useVideoDay();
const format = useDayFormat();
const contextMenu = useContextMenu();
const dialogs = useSeriesDialogs();
const publishingDialogs = usePublishingDialogs();
const actions = useSeriesActions();

const showing = ref(false);

const day = (value: string): string => format.value.day(value, props.list.today);
const everyText = (every: Every): string =>
    every.key === 'series.every.days' ? t(every.key, { n: every.n }, every.n) : t(every.key, { weekday: format.value.weekday(every.day) });

function videosText(series: SeriesView, every: Every): string {
    const items = series.videos.map((video) => {
        const text = videoText(videoDay(video.day, 1, series.everyDays, series.firstOn), series.everyDays);
        return video.kind === null ? text : `${text} (${t(kindNameKey(video.kind))})`;
    });
    const list = new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(items);
    if (every.key === 'series.every.days') {
        return t('series.cadence.videosDays', { every: everyText(every), videos: list });
    }
    return t(every.key === 'series.every.weekly' ? 'series.cadence.videosWeekly' : 'series.cadence.videosFortnightly', { videos: list });
}

const stateText = computed(() => {
    const line = stateLine(props.series);
    return line.key === 'series.state.pilot' ? t(line.key, { made: line.made, of: line.of }, line.made) : t(line.key);
});

const facts = computed(() => {
    const series = props.series;
    const parts: string[] = [];
    const cadence = cadenceLine(series);
    if (cadence !== null && !('key' in cadence) && series.videos.length > 1) {
        parts.push(videosText(series, cadence.every));
    } else if (cadence !== null) {
        parts.push(
            'key' in cadence ? t(cadence.key) : t('series.cadence.from', { every: everyText(cadence.every), day: day(cadence.day) }),
        );
    }
    const next = nextLine(series);
    if (next !== null) {
        const kind = series.videos.length > 1 ? (series.next?.kind ?? null) : null;
        const when = kind === null ? day(next.day) : `${day(next.day)} (${t(kindNameKey(kind))})`;
        parts.push(t(next.key, { day: when, n: next.n ?? '' }));
    }
    parts.push(t('series.perShoot', { n: series.videosPerShoot }, series.videosPerShoot));
    if (series.published > 0) {
        parts.push(t('series.published', { n: series.published }, series.published));
    }
    const ready = readyLine(series);
    if (ready !== null) {
        parts.push(t('series.ready', ready));
    }
    return parts.join(' ');
});

const decisionDue = computed(() => props.series.pilot?.decisionDue === true);
const live = computed(() => props.series.state === 'pilot' || props.series.state === 'active');

const edit = (): void => {
    dialogs.edit(props.series, props.list.rhythmEveryDays);
};
const keep = (): void => {
    dialogs.keep(props.series);
};
const end = (): void => {
    void actions.end(props.series);
};

const menu = computed<MenuEntry[]>(() => {
    const series = props.series;
    const entries: MenuEntry[] = [{ id: 'edit-series', label: t('series.menu.edit'), keys: '↩', run: edit }];
    if (series.state !== 'ended') {
        entries.push({
            id: 'add-episode',
            label: t('series.menu.addEpisode'),
            run: () => {
                publishingDialogs.add(series.id);
            },
        });
    }
    entries.push({
        id: 'show-episodes',
        label: showing.value ? t('series.menu.hideEpisodes') : t('series.menu.showEpisodes'),
        run: () => {
            showing.value = !showing.value;
        },
    });
    if (!series.feedsRhythm) {
        entries.push(SEPARATOR);
        if (series.state === 'pilot') {
            entries.push({ id: 'keep-series', label: t('series.menu.keep'), run: keep });
        }
        if (live.value) {
            entries.push({ id: 'pause-series', label: t('series.menu.pause'), run: () => void actions.pause(series) });
        }
        if (series.state === 'paused') {
            entries.push({
                id: 'resume-series',
                label: t('series.menu.resume'),
                run: () => {
                    dialogs.resume(series);
                },
            });
        }
        entries.push(
            series.state === 'ended'
                ? {
                      id: 'start-series-again',
                      label: t('series.menu.startAgain'),
                      run: () => {
                          dialogs.resume(series);
                      },
                  }
                : { id: 'end-series', label: t('series.menu.end'), run: end },
        );
        if (series.state !== 'ended' && series.videos.length === 1) {
            entries.push({
                id: 'feed-rhythm',
                label: t('series.menu.feedRhythm'),
                run: () => void actions.feedRhythm(props.list, series.id).catch(actions.fail),
            });
        }
    }
    if (series.deletable) {
        entries.push(SEPARATOR, {
            id: 'delete-series',
            label: t('series.menu.delete'),
            danger: true,
            run: () => void actions.remove(series, props.list.today),
        });
    }
    return entries;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.target === event.currentTarget && event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        edit();
    }
}
</script>

<template>
    <li :id="`series-${series.id}`" class="series-row" :data-series-id="series.id" @contextmenu="contextMenu.open($event, menu)">
        <div class="series-row__line" data-series-row role="group" tabindex="0" :aria-label="series.name" @keydown="onKeydown">
            <div class="series-row__body">
                <p class="series-row__head">
                    <button type="button" class="series-row__name" tabindex="-1" @click="edit">{{ series.name }}</button>
                    <span :class="['series-row__state', `series-row__state--${series.state}`]">{{ stateText }}</span>
                </p>
                <p v-if="series.premise !== null" class="series-row__premise">{{ series.premise }}</p>
                <p v-if="facts !== ''" class="series-row__facts">{{ facts }}</p>
                <div v-if="decisionDue" class="series-row__decision">
                    <p class="series-row__decision-text">{{ t('series.pilotOut') }}</p>
                    <div class="series-row__decision-actions">
                        <BaseButton size="compact" @click="keep">{{ t('series.menu.keep') }}</BaseButton>
                        <BaseButton size="compact" @click="edit">{{ t('series.menu.edit') }}</BaseButton>
                        <BaseButton size="compact" @click="end">{{ t('series.menu.end') }}</BaseButton>
                    </div>
                </div>
            </div>
            <RowMenu :items="menu" />
        </div>
        <SeriesEpisodes v-if="showing" :series-id="series.id" :today="list.today" :inks="inks" :covers="covers" />
    </li>
</template>

<style scoped>
.series-row {
    border-top: var(--rule) solid var(--color-rule);
}

.series-row:first-child {
    border-top: none;
}

.series-row__line {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 2rem;
    align-items: start;
    gap: var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-3) 0;
}

.series-row__line:hover {
    background: var(--color-hover);
}

.series-row__line:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.series-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.series-row__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
}

.series-row__name {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    overflow-wrap: anywhere;
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
    cursor: pointer;
}

.series-row__name:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.series-row__state {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.series-row__state--pilot {
    color: var(--color-ink);
}

.series-row__premise {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.series-row__facts {
    max-width: var(--measure);
    font: 400 var(--text-meta) / 1.5 var(--font-sleeve);
}

.series-row__decision {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    margin-top: var(--space-2);
}

.series-row__decision-text {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.series-row__decision-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
