<script setup lang="ts">
import { Info, TriangleAlert } from '@lucide/vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, WarningView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { isDay, suggestedFriday } from '../../../domain/dates/days';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ release: ReleaseDetailView }>();
const emit = defineEmits<{ plan: []; addSongs: []; tracklist: [] }>();

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const dialogs = useReleaseDialogs();
const page = useReleasePage();

const text = (value: string | number | undefined): string => (value === undefined ? '' : String(value));

function sentence(warning: WarningView): string {
    const params = warning.params;
    switch (warning.code) {
        case 'not_friday': {
            const day = text(params['day']);
            return t('warnings.not_friday', { weekday: isDay(day) ? format.value.weekday(day) : text(params['weekday']) });
        }
        case 'type_mismatch':
            return t('warnings.type_mismatch', { ...params, expected: t(`releases.types.${text(params['expected'])}`) });
        case 'durations_missing':
        case 'open_stages_after_release': {
            const count = Number(params['count'] ?? 0);
            return t(`warnings.${warning.code}`, { count }, count);
        }
        case 'single_after_slot': {
            const deadline = text(params['deadline']);
            return t('warnings.single_after_slot', {
                ...params,
                deadline: isDay(deadline) ? format.value.day(deadline, props.release.today) : deadline,
            });
        }
        default:
            return t(`warnings.${warning.code}`, params);
    }
}

type Tone = 'ink' | 'muted' | 'late' | 'missing';

function tone(warning: WarningView): Tone {
    if (warning.code === 'pitch_window_closed' || warning.code === 'upload_too_late') {
        return 'late';
    }
    if (warning.code === 'final_master_not_found') {
        return 'missing';
    }
    return warning.severity === 'info' ? 'muted' : 'ink';
}

interface WarningAction {
    label: string;
    run: () => void;
}

const fail = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

function singleOf(id: string) {
    return props.release.singles.find((single) => single.id === id) ?? null;
}

function songOf(id: string) {
    return props.release.tracks.find((track) => track.song.id === id)?.song ?? null;
}

const fridayFor = (day: string): string => suggestedFriday(day, props.release.today, 'before');

function useFriday(): void {
    const day = props.release.releaseOn;
    if (day === null) {
        return;
    }
    const friday = fridayFor(day);
    api.change('reschedule-release', { id: props.release.id, releaseOn: friday, shiftSingles: false }).then(() => {
        toast.success(t('release.date.moved', { dayYear: format.value.dayYear(friday) }));
    }, fail);
}

function skipPitch(): void {
    const step = props.release.plan.steps.find((candidate) => candidate.templateKey === 'spotify_pitch');
    if (step !== undefined) {
        void page.setStepStatus(step, 'skipped');
    }
}

function action(warning: WarningView): WarningAction | null {
    const params = warning.params;
    const make = (label: string, run: () => void): WarningAction => ({ label, run });
    switch (warning.code) {
        case 'not_friday': {
            const day = props.release.releaseOn;
            return day === null
                ? null
                : make(t('warnings.action.useFriday', { day: format.value.day(fridayFor(day), props.release.today) }), useFriday);
        }
        case 'type_mismatch':
            return make(t('warnings.action.changeType'), () => {
                dialogs.changeType(props.release);
            });
        case 'durations_missing':
            return make(t('warnings.action.openSongs'), () => {
                void router.push('/songs');
            });
        case 'no_tracks':
            return make(t('warnings.action.addSongs'), () => {
                emit('addSongs');
            });
        case 'single_too_close':
        case 'single_after_slot': {
            const single = singleOf(text(params['singleId']));
            return single === null
                ? null
                : make(t('warnings.action.changeSingleDate'), () => {
                      dialogs.reschedule(single);
                  });
        }
        case 'releases_too_close':
            return make(t('warnings.action.changeReleaseDate'), () => {
                dialogs.reschedule(props.release);
            });
        case 'final_master_missing':
        case 'final_master_not_found':
        case 'isrc_to_reuse': {
            const song = songOf(text(params['songId']));
            return song === null
                ? null
                : make(t('warnings.action.openSong', { song: song.title }), () => {
                      void router.push(`/songs/${song.id}`);
                  });
        }
        case 'open_stages_after_release':
            return make(t('warnings.action.openTracklist'), () => {
                emit('tracklist');
            });
        case 'pitch_window_closed':
            return make(t('warnings.action.skipPitch'), skipPitch);
        case 'upload_too_late':
            return make(t('warnings.action.openPlan'), () => {
                emit('plan');
            });
    }
}
</script>

<template>
    <ul class="warning-list">
        <li v-for="(warning, index) in release.warnings" :key="`${warning.code}-${index}`" class="warning-list__row">
            <Info v-if="tone(warning) === 'muted'" class="warning-list__icon warning-list__icon--muted" aria-hidden="true" />
            <TriangleAlert v-else :class="['warning-list__icon', `warning-list__icon--${tone(warning)}`]" aria-hidden="true" />
            <p class="warning-list__text">{{ sentence(warning) }}</p>
            <BaseButton v-if="action(warning) !== null" size="compact" class="warning-list__action" @click="action(warning)?.run()">{{
                action(warning)?.label
            }}</BaseButton>
        </li>
    </ul>
</template>

<style scoped>
.warning-list {
    display: flex;
    flex-direction: column;
    max-width: 48rem;
}

.warning-list__row {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr) auto;
    align-items: start;
    gap: var(--space-3);
    padding: var(--space-2) 0;
}

.warning-list__row + .warning-list__row {
    border-top: var(--rule) solid var(--color-rule);
}

.warning-list__icon {
    width: 1rem;
    height: 1rem;
    margin-top: 0.25rem;
}

.warning-list__icon--ink {
    color: var(--color-ink);
}

.warning-list__icon--muted {
    color: var(--color-muted);
}

.warning-list__icon--late {
    color: var(--color-late-mark);
}

.warning-list__icon--missing {
    color: var(--color-missing-mark);
}

.warning-list__text {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

@container main (max-width: 52rem) {
    .warning-list__row {
        grid-template-columns: 1rem minmax(0, 1fr);
    }

    .warning-list__action {
        grid-column: 2;
        justify-self: start;
    }
}
</style>
