<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { I18nT, useI18n } from 'vue-i18n';
import type { DayString, TrackView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import PlayDisc, { type DiscState } from '../files/PlayDisc.vue';
import type { InkState } from '../../composables/useInkIn';
import { formatDuration } from '../../../domain/releases/durations';
import type { TrackLine } from '../../../domain/releases/trackLine';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{
    track: TrackView;
    line: TrackLine;
    ink: InkState;
    today: DayString;
    focusable: boolean;
    playing: boolean;
    loading: boolean;
    pressed?: boolean;
}>();

const emit = defineEmits<{
    play: [];
    open: [];
    move: [delta: -1 | 1];
    remove: [];
    menu: [event: MouseEvent];
    focused: [];
}>();

const { t } = useI18n();
const format = useDayFormat();

const stageName = computed(() => {
    const stage = props.line.stage;
    if (stage === null) {
        return null;
    }
    return stage.title ?? t(`stages.${stage.key ?? ''}.title`);
});

const disc = computed<DiscState>(() => {
    if (props.track.finalMaster?.missing === true) {
        return 'missing';
    }
    if (props.loading) {
        return 'loading';
    }
    if (props.playing) {
        return 'playing';
    }
    return props.ink.unpressed ? 'idle' : 'final';
});

const discLabel = computed(() => {
    if (props.playing) {
        return t('files.pause');
    }
    const version = props.track.finalMaster?.version ?? null;
    return version === null
        ? t('release.track.playFinalAria', { song: props.track.song.title })
        : t('release.track.playAria', { n: version, song: props.track.song.title });
});

const duration = computed(() => (props.track.song.durationSeconds === null ? null : formatDuration(props.track.song.durationSeconds)));

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey) {
        return;
    }
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault();
        emit('move', event.key === 'ArrowUp' ? -1 : 1);
        return;
    }
    if (event.altKey) {
        return;
    }
    if (event.key === 'Enter') {
        event.preventDefault();
        emit('open');
    } else if (event.key === ' ') {
        event.preventDefault();
        if (props.track.song.hasFinalMaster) {
            emit('play');
        }
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        emit('remove');
    }
}
</script>

<template>
    <li
        :class="[
            'track-row',
            {
                'track-row--pressing': ink.pressing,
                'track-row--unpressed': ink.unpressed,
                'track-row--moving': ink.index !== null,
            },
        ]"
        :data-song="track.song.id"
        :tabindex="focusable ? 0 : -1"
        :style="ink.minHeight === null ? undefined : { minHeight: ink.minHeight }"
        @keydown="onKeydown"
        @focus="emit('focused')"
        @contextmenu="emit('menu', $event)"
    >
        <span class="track-row__number tnum">{{ track.position }}</span>
        <span class="track-row__body">
            <RouterLink class="track-row__title" :to="`/songs/${track.song.id}`" tabindex="-1" draggable="false">
                <InkedTitle
                    class="track-row__ink"
                    size="lead"
                    :ink="ink.ink"
                    :final="ink.final"
                    :style="ink.index === null ? undefined : { '--i': ink.index }"
                    >{{ track.song.title }}</InkedTitle
                >
            </RouterLink>
            <span class="track-row__sub">
                <span v-if="line.final !== null" class="track-row__part">{{
                    line.final.version === null ? t('release.track.finalNoVersion') : t('release.track.final', { n: line.final.version })
                }}</span>
                <template v-else-if="stageName !== null">
                    <I18nT
                        v-if="line.needed !== null && line.needed.late !== null"
                        keypath="release.track.late"
                        tag="span"
                        class="track-row__part"
                    >
                        <template #stage>{{ stageName }}</template>
                        <template #late
                            ><span class="track-row__late">{{
                                t('common.daysLate', { n: line.needed.late }, line.needed.late)
                            }}</span></template
                        >
                    </I18nT>
                    <span v-else-if="line.needed !== null" class="track-row__part">{{
                        t('release.track.needed', { stage: stageName, day: format.day(line.needed.day, today) })
                    }}</span>
                    <span v-else class="track-row__part">{{ stageName }}</span>
                </template>
                <span v-if="line.single !== null" class="track-row__part">{{
                    line.single.day === null
                        ? t('release.track.singleNoDate')
                        : t('release.track.single', { day: format.day(line.single.day, today) })
                }}</span>
                <span v-if="line.flag === 'noFinal'" class="track-row__flag">{{ t('release.track.noFinal') }}</span>
                <span v-else-if="line.flag === 'finalMissing'" class="track-row__flag track-row__flag--missing">{{
                    t('release.track.finalMissing')
                }}</span>
            </span>
        </span>
        <span class="track-row__disc">
            <PlayDisc v-if="track.song.hasFinalMaster" :state="disc" :label="discLabel" tabindex="-1" @press="emit('play')" />
        </span>
        <span v-if="duration !== null" class="track-row__duration tnum">{{ duration }}</span>
        <span v-else-if="!pressed" class="track-row__duration track-row__duration--unknown tnum" :title="t('release.track.noDuration')">{{
            t('release.track.durationUnknown')
        }}</span>
    </li>
</template>

<style scoped>
.track-row {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) 1.25rem 2.75rem;
    align-items: first baseline;
    gap: var(--space-2);
    padding: 0.25rem 0;
    border-radius: var(--radius-print);
    user-select: none;
}

.track-row:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.track-row__number {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.2 var(--font-sleeve);
    text-align: right;
}

.track-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.track-row__title {
    align-self: flex-start;
    max-width: 100%;
    color: inherit;
    font-size: var(--text-lead);
    line-height: 1.15;
    letter-spacing: -0.005em;
    overflow-wrap: anywhere;
    text-decoration: none;
    -webkit-user-drag: none;
}

.track-row__title:hover {
    text-decoration: underline;
    text-decoration-thickness: var(--rule);
    text-underline-offset: 0.1875rem;
}

.track-row__sub {
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.35 var(--font-sleeve);
}

.track-row__part + .track-row__part::before {
    content: ' ';
}

.track-row__late {
    color: var(--color-late);
}

.track-row__flag {
    display: block;
}

.track-row__flag--missing {
    color: var(--color-missing);
}

.track-row__disc {
    display: inline-flex;
    align-self: center;
    justify-content: center;
}

.track-row__duration {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.2 var(--font-sleeve);
    text-align: right;
    transition: opacity var(--duration-press) var(--ease-out);
}

.track-row--unpressed .track-row__duration {
    opacity: 0;
}

.track-row--moving .track-row__ink {
    transition: --ink var(--duration-ink) var(--ease-ink) calc(var(--i, 0) * var(--stagger, 0ms));
}

.track-row--pressing .track-row__ink {
    transition: font-weight var(--duration-press) var(--ease-out);
}
</style>
