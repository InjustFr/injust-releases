<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { I18nT, useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import SongFootage from './SongFootage.vue';
import SongPromotion from './SongPromotion.vue';
import SongReleaseInfo from '../sheet/SongReleaseInfo.vue';
import { mediaUrl } from '../../../domain/files/mediaUrl';
import { formatDuration } from '../../../domain/releases/durations';
import { songOn } from '../../../domain/songs/list';
import { SONG_CLOSENESSES, SONG_TAKES } from '../../../domain/songs/opinions';
import { songStatus } from '../../../domain/songs/stages';
import { keyParts } from '../../../domain/songs/traits';
import { useDayFormat } from '../../../application/useDayFormat';
import { useMediaDuration } from '../../composables/useMediaDuration';
import { useSongActions } from '../../../application/useSongActions';
import { useSongDialogs, type SongField } from '../../../application/useSongDialogs';

const props = defineProps<{ song: SongDetailView }>();

const { t } = useI18n();
const format = useDayFormat();
const dialogs = useSongDialogs();
const actions = useSongActions();

const stageName = (stage: { key: string | null; title: string | null }): string => stage.title ?? t(`stages.${stage.key ?? ''}.title`);

const status = computed(() => songStatus(props.song));
const statusText = computed(() => {
    const value = status.value;
    switch (value.kind) {
        case 'shelved':
            return t('song.shelvedStatus');
        case 'finished':
            return value.version === null ? t('song.finishedNoMaster') : t('song.finished', { n: value.version });
        case 'empty':
            return t('song.noStages');
        case 'stage':
            return t('song.status', {
                stage: stageName(value),
                position: value.position,
                total: value.total,
                progress: format.value.percent(value.progress),
            });
    }
});
const needed = computed(() => (status.value.kind === 'stage' ? status.value.needed : null));
const neededText = computed(() => {
    const value = needed.value;
    if (value === null) {
        return null;
    }
    const day = format.value.day(value.day, props.song.today);
    return value.late === null
        ? t('song.needed', { day, release: value.release })
        : t('song.neededLate', { day, release: value.release, late: t('common.daysLate', { n: value.late }, value.late) });
});

const decimals = (value: number): number => (Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2);

const keyName = (code: string): string => {
    const parts = keyParts(code);
    return parts === null ? code : t('keys.pattern', { tonic: t(`keys.tonic.${parts.tonic}`), mode: t(`keys.mode.${parts.mode}`) });
};

const finalMaster = computed(() => props.song.masters.find((master) => master.id === props.song.finalMasterId) ?? null);
const masterUrl = computed(() => (props.song.durationSeconds === null && finalMaster.value !== null ? mediaUrl(finalMaster.value) : null));
const masterDuration = useMediaDuration(masterUrl);

interface Fact {
    field: SongField;
    label: string;
    value: string;
    empty: boolean;
}

const facts = computed<Fact[]>(() => {
    const song = props.song;
    return [
        {
            field: 'bpm',
            label: t('song.facts.tempo'),
            value:
                song.bpm === null
                    ? t('song.facts.addTempo')
                    : t('song.facts.bpm', { n: format.value.number(song.bpm, decimals(song.bpm)) }),
            empty: song.bpm === null,
        },
        {
            field: 'key',
            label: t('song.facts.key'),
            value: song.key === null ? t('song.facts.addKey') : keyName(song.key),
            empty: song.key === null,
        },
        {
            field: 'tuning',
            label: t('song.facts.tuning'),
            value: song.tuning ?? t('song.facts.addTuning'),
            empty: song.tuning === null,
        },
        {
            field: 'duration',
            label: t('song.facts.duration'),
            value: song.durationSeconds === null ? t('song.facts.addDuration') : formatDuration(song.durationSeconds),
            empty: song.durationSeconds === null,
        },
        {
            field: 'isrc',
            label: t('song.facts.isrc'),
            value: song.isrc ?? t('song.facts.isrcNone'),
            empty: song.isrc === null,
        },
    ];
});

const helper = computed(() => {
    const seconds = masterDuration.value;
    const master = finalMaster.value;
    if (props.song.durationSeconds !== null || seconds === null || master === null) {
        return null;
    }
    return { seconds, text: t('song.facts.useMaster', { duration: formatDuration(seconds), n: master.version ?? 0 }) };
});

async function useMasterDuration(): Promise<void> {
    const value = helper.value;
    const song = props.song;
    if (value === null) {
        return;
    }
    await actions.saveDuration(song, value.seconds);
}

const takeOptions = computed(() => [
    { value: null, label: t('songs.take.empty') },
    ...SONG_TAKES.map((value) => ({ value, label: t(`songs.take.${value}`) })),
]);
const closenessOptions = computed(() => [
    { value: null, label: t('songs.closeness.empty') },
    ...SONG_CLOSENESSES.map((value) => ({ value, label: t(`songs.closeness.${value}`) })),
]);

const on = computed(() => {
    const grouped = songOn(props.song.releases);
    const items = [
        ...grouped.releases.map((release) => ({ id: release.id, text: release.title })),
        ...grouped.singles.map((release) => ({ id: release.id, text: t('song.onSingleItem', { title: release.title }) })),
    ];
    return { items, parts: format.value.listParts(items.map((item) => item.text)) };
});
</script>

<template>
    <div class="song-facts">
        <p class="song-facts__status">
            <span>{{ statusText }}</span>
            <span
                v-if="neededText !== null"
                :class="['song-facts__needed', { 'song-facts__needed--late': needed !== null && needed.late !== null }]"
                >{{ neededText }}</span
            >
        </p>
        <dl class="song-facts__list" :aria-label="t('song.facts.label')">
            <div v-for="fact in facts" :key="fact.field" class="song-facts__fact">
                <dt class="song-facts__label">{{ fact.label }}</dt>
                <dd class="song-facts__value">
                    <button
                        v-if="fact.field === 'duration' && helper !== null"
                        type="button"
                        class="song-facts__button song-facts__button--helper tnum"
                        @click="useMasterDuration"
                    >
                        {{ helper.text }}
                    </button>
                    <button
                        v-else
                        type="button"
                        :class="['song-facts__button', 'tnum', { 'song-facts__button--empty': fact.empty }]"
                        @click="dialogs.edit(song, fact.field)"
                    >
                        {{ fact.value }}
                    </button>
                </dd>
            </div>
        </dl>
        <div class="song-facts__opinions">
            <div class="song-facts__opinion">
                <span class="song-facts__label" aria-hidden="true">{{ t('songs.take.label') }}</span>
                <BaseSelect
                    :model-value="song.take"
                    :options="takeOptions"
                    :label="t('songs.take.label')"
                    @update:model-value="actions.choose(song, song.take, { field: 'take', value: $event })"
                />
            </div>
            <div class="song-facts__opinion">
                <span class="song-facts__label" aria-hidden="true">{{ t('songs.closeness.label') }}</span>
                <BaseSelect
                    :model-value="song.closeness"
                    :options="closenessOptions"
                    :label="t('songs.closeness.label')"
                    @update:model-value="actions.choose(song, song.closeness, { field: 'closeness', value: $event })"
                />
            </div>
        </div>
        <SongReleaseInfo :song="song" />
        <SongFootage :song="song" />
        <I18nT v-if="on.items.length > 0" keypath="song.on" tag="p" class="song-facts__on song-facts__on--releases">
            <template #releases
                ><template v-for="(part, index) in on.parts" :key="index"
                    ><RouterLink
                        v-if="part.index !== null"
                        class="song-facts__release"
                        :to="`/releases/${on.items[part.index]?.id ?? ''}`"
                        >{{ part.value }}</RouterLink
                    ><template v-else>{{ part.value }}</template></template
                ></template
            >
        </I18nT>
        <p v-else class="song-facts__on">
            <span>{{ t('song.notOnRelease') }}</span>
            <BaseButton size="compact" variant="ghost" @click="dialogs.addToRelease(song)">{{ t('song.addToRelease') }}</BaseButton>
        </p>
        <SongPromotion :song="song" />
        <p v-if="song.state === 'shelved'" class="song-facts__banner" role="status">
            <span>{{ t('song.shelvedBanner') }}</span>
            <BaseButton size="compact" @click="actions.unshelve(song)">{{ t('song.unshelve') }}</BaseButton>
        </p>
    </div>
</template>

<style scoped>
.song-facts {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.song-facts__status {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.song-facts__needed {
    color: var(--color-ink);
    font-weight: 500;
}

.song-facts__needed--late {
    color: var(--color-late);
}

.song-facts__list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-5);
}

.song-facts__fact {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
}

.song-facts__label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.song-facts__button {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
}

.song-facts__button:hover {
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
}

.song-facts__button--empty {
    color: var(--color-muted);
    font-weight: 400;
}

.song-facts__button--helper {
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
}

.song-facts__opinions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
}

.song-facts__opinion {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
}

.song-facts__on {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.song-facts__on--releases {
    display: block;
}

.song-facts__release {
    color: var(--color-ink);
    font-weight: 500;
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
}

.song-facts__banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    max-width: 48rem;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-control);
    background: var(--color-band);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
