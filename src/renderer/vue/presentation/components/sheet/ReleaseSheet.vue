<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, ReleaseSheetView, SheetFieldView, SheetEditTarget, SongRefView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import InkedTitle from '../ui/InkedTitle.vue';
import CopyButton from './CopyButton.vue';
import SheetFieldRow from './SheetFieldRow.vue';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useSheetActions } from '../../../application/useSheetActions';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useSheetWords } from '../../../application/useSheetWords';
import { useSongDialogs } from '../../../application/useSongDialogs';
import { useToast } from '../../../application/useToast';
import { sheetRows } from '../../../domain/sheet/fields';
import { ledeText } from '../../../domain/sheet/lede';
import { inkOf, type Ink } from '../../../domain/songs/ink';

const props = defineProps<{ release: ReleaseDetailView }>();
const emit = defineEmits<{ tracklist: []; files: [] }>();

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const releaseDialogs = useReleaseDialogs();
const songDialogs = useSongDialogs();
const dialogs = useSheetDialogs();
const actions = useSheetActions();

const sheet = ref<ReleaseSheetView | null>(null);
const announced = ref('');
const declaredShown = ref(false);
const saving = ref(false);

watch(
    () => props.release.id,
    (id) => {
        sheet.value = null;
        void api
            .load('show-release-sheet', { releaseId: id }, sheet, (error) => {
                toast.error(error.message);
            })
            .catch(() => undefined);
    },
    { immediate: true },
);

const words = useSheetWords();

const lede = computed(() => (sheet.value === null ? '' : ledeText(sheet.value.counts, words.value.t)));

const inks = computed(() => new Map(props.release.tracks.map((track) => [track.song.id, inkOf(track.song)])));
const inkFor = (song: SongRefView): Ink => inks.value.get(song.id) ?? { ink: 0, final: false };

const languageMissing = computed(() => {
    const count = (sheet.value?.distrokid.tracks ?? []).filter((track) =>
        track.fields.some((field) => field.key === 'track.language' && field.state === 'missing'),
    ).length;
    return count === 0 ? null : t('sheet.languageMissing', { n: count }, count);
});
const extraFor = (field: SheetFieldView): string | null => (field.key === 'release.language' ? languageMissing.value : null);

const stepPrevious = computed(() => {
    const target = sheet.value?.sacem.stepToTick ?? null;
    return target === null ? null : (props.release.plan.steps.find((step) => step.id === target.stepId) ?? null);
});
const stepTitle = computed(() => {
    const step = stepPrevious.value;
    return step === null ? '' : (step.title ?? t(`steps.${step.templateKey ?? ''}.title`));
});

const declaredLine = computed(() => {
    const declared = sheet.value?.sacem.declared ?? [];
    return t(
        'sheet.works.declared',
        { n: declared.length, songs: format.value.list(declared.map((entry) => entry.song.title)) },
        declared.length,
    );
});

function copied(label: string): void {
    announced.value = '';
    announced.value = t('sheet.copied', { field: label });
}

async function openSongDetails(songId: string, field: 'title' | 'isrc' | 'duration'): Promise<void> {
    try {
        songDialogs.edit(await api.get('show-song', { id: songId }), field);
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

async function openContributor(contributorId: string): Promise<void> {
    try {
        const view = await api.get('list-contributors', {});
        const person = view.contributors.find((candidate) => candidate.id === contributorId) ?? null;
        if (person !== null) {
            await dialogs.contributor(person);
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

function edit(target: SheetEditTarget): void {
    const release = props.release;
    switch (target.type) {
        case 'settings-artist':
            void router.push({ path: '/settings', hash: '#artist' });
            return;
        case 'edit-release':
            releaseDialogs.edit(release, target.field);
            return;
        case 'release-date':
            releaseDialogs.reschedule(release);
            return;
        case 'genres':
            dialogs.genres(release);
            return;
        case 'tracklist':
            emit('tracklist');
            return;
        case 'files-tab':
            emit('files');
            return;
        case 'song-details':
            void openSongDetails(target.songId, target.field);
            return;
        case 'release-info':
            dialogs.releaseInfo(target.songId, target.field);
            return;
        case 'credits':
            dialogs.credits(target.songId);
            return;
        case 'contributor':
            void openContributor(target.contributorId);
            return;
        case 'lyrics':
            void router.push({ path: `/songs/${target.songId}`, hash: '#lyrics' });
            return;
        case 'song-files':
            void router.push({ path: `/songs/${target.songId}`, hash: '#files' });
            return;
    }
}

function onEdit(field: SheetFieldView): void {
    if (field.edit !== null) {
        edit(field.edit);
    }
}

async function saveText(): Promise<void> {
    saving.value = true;
    try {
        await actions.saveText(props.release.id);
    } finally {
        saving.value = false;
    }
}

function tick(): void {
    const target = sheet.value?.sacem.stepToTick ?? null;
    const step = stepPrevious.value;
    if (target !== null && step !== null) {
        void actions.tickStep({ stepId: target.stepId, title: stepTitle.value, previous: step.status });
    }
}
</script>

<template>
    <div class="release-sheet">
        <template v-if="sheet !== null">
            <div class="release-sheet__lede">
                <p class="release-sheet__lede-text">{{ lede }}</p>
                <BaseButton class="release-sheet__save" :loading="saving" @click="saveText">{{ t('sheet.save') }}</BaseButton>
            </div>

            <section class="release-sheet__section" aria-labelledby="sheet-distrokid">
                <h2 id="sheet-distrokid" class="release-sheet__h2">{{ t('sheet.distrokid') }}</h2>
                <h3 class="release-sheet__h3">{{ t('sheet.block.release') }}</h3>
                <div class="release-sheet__fields">
                    <SheetFieldRow
                        v-for="(row, index) in sheetRows(sheet.distrokid.fields)"
                        :key="`${row.field.key}-${index}`"
                        :field="row.field"
                        :words="words"
                        :show-label="row.label"
                        :sub="row.sub"
                        :extra="extraFor(row.field)"
                        @edit="onEdit"
                        @copied="copied"
                    />
                </div>

                <h3 class="release-sheet__h3">{{ t('sheet.block.tracks') }}</h3>
                <p v-if="sheet.distrokid.tracks.length === 0" class="release-sheet__empty">
                    <span>{{ t('sheet.emptyTracks') }}</span>
                    <BaseButton size="compact" @click="emit('tracklist')">{{ t('sheet.openTracklist') }}</BaseButton>
                </p>
                <section
                    v-for="track in sheet.distrokid.tracks"
                    :key="`${track.position}-${track.song.id}`"
                    class="release-sheet__track"
                    :aria-label="t('sheet.trackLabel', { n: track.position, title: track.song.title })"
                >
                    <h4 class="release-sheet__track-title">
                        <span class="release-sheet__number tnum" aria-hidden="true">{{ track.position }}</span>
                        <InkedTitle :ink="inkFor(track.song).ink" :final="inkFor(track.song).final">{{ track.song.title }}</InkedTitle>
                    </h4>
                    <div class="release-sheet__fields release-sheet__fields--track">
                        <SheetFieldRow
                            v-for="(row, index) in sheetRows(track.fields)"
                            :key="`${row.field.key}-${index}`"
                            :field="row.field"
                            :words="words"
                            :show-label="row.label"
                            :sub="row.sub"
                            @edit="onEdit"
                            @copied="copied"
                        />
                    </div>
                </section>
            </section>

            <section v-if="sheet.distrokid.tracks.length > 0" class="release-sheet__section" aria-labelledby="sheet-sacem">
                <h2 id="sheet-sacem" class="release-sheet__h2">{{ t('sheet.sacem') }}</h2>
                <p class="release-sheet__note">
                    {{
                        sheet.sacem.works.length === 0
                            ? t('sheet.works.none')
                            : t('sheet.works.lede', { n: sheet.sacem.works.length }, sheet.sacem.works.length)
                    }}
                </p>
                <p v-if="sheet.sacem.stepToTick !== null && stepPrevious !== null" class="release-sheet__tick">
                    <BaseButton variant="primary" size="compact" @click="tick">{{
                        t('sheet.works.tickStep', { step: stepTitle })
                    }}</BaseButton>
                </p>
                <section v-for="work in sheet.sacem.works" :key="work.song.id" class="release-sheet__track" :aria-label="work.song.title">
                    <div class="release-sheet__work-head">
                        <h3 class="release-sheet__track-title release-sheet__track-title--work">
                            <InkedTitle :ink="inkFor(work.song).ink" :final="inkFor(work.song).final">{{ work.song.title }}</InkedTitle>
                        </h3>
                        <BaseButton size="compact" @click="dialogs.declare(work.song)">{{ t('sheet.works.markDeclared') }}</BaseButton>
                    </div>
                    <div class="release-sheet__fields release-sheet__fields--track">
                        <SheetFieldRow
                            v-for="(row, index) in sheetRows(work.fields)"
                            :key="`${row.field.key}-${index}`"
                            :field="row.field"
                            :words="words"
                            :show-label="row.label"
                            :sub="row.sub"
                            @edit="onEdit"
                            @copied="copied"
                        />
                    </div>
                </section>
                <div v-if="sheet.sacem.declared.length > 0" class="release-sheet__declared">
                    <p class="release-sheet__declared-line">
                        <span>{{ declaredLine }}</span>
                        <BaseButton size="compact" variant="ghost" :aria-expanded="declaredShown" @click="declaredShown = !declaredShown">{{
                            declaredShown ? t('common.hide') : t('common.show')
                        }}</BaseButton>
                    </p>
                    <ul v-if="declaredShown" class="release-sheet__declared-list">
                        <li v-for="entry in sheet.sacem.declared" :key="entry.song.id" class="release-sheet__declared-item">
                            <InkedTitle :ink="inkFor(entry.song).ink" :final="inkFor(entry.song).final">{{ entry.song.title }}</InkedTitle>
                            <span class="release-sheet__declared-on">{{
                                t('sheet.works.declaredOn', { dayYear: format.dayYear(entry.on) })
                            }}</span>
                            <span v-if="entry.iswc !== null" class="release-sheet__iswc tnum"
                                >{{ entry.iswc }}<CopyButton :text="entry.iswc" field="ISWC" small @copied="copied"
                            /></span>
                            <template v-else>
                                <span class="release-sheet__declared-on">{{ t('sheet.works.noIswc') }}</span>
                                <BaseButton size="compact" variant="ghost" @click="dialogs.releaseInfo(entry.song.id, 'iswc')">{{
                                    t('sheet.works.addIswc')
                                }}</BaseButton>
                            </template>
                            <BaseButton size="compact" variant="ghost" @click="dialogs.declare(entry.song, entry.on)">{{
                                t('sheet.declare.change')
                            }}</BaseButton>
                        </li>
                    </ul>
                </div>
            </section>
            <p class="visually-hidden" aria-live="polite">{{ announced }}</p>
        </template>
    </div>
</template>

<style scoped>
.release-sheet {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    max-width: 56rem;
    container: sheet / inline-size;
}

.release-sheet__lede {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3) var(--space-5);
}

.release-sheet__lede-text {
    flex: 1 1 24rem;
    max-width: var(--measure);
    font: 400 var(--notes-lede) / 1.55 var(--font-notes);
}

.release-sheet__section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.release-sheet__h2 {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.release-sheet__h3 {
    margin-top: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule-strong);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.release-sheet__fields {
    display: flex;
    flex-direction: column;
}

.release-sheet__fields--track {
    padding-left: var(--gutter-number);
}

.release-sheet__track {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-top: var(--space-4);
}

.release-sheet__track-title {
    display: flex;
    align-items: baseline;
    font: 500 var(--text-lead) / 1.3 var(--font-sleeve);
}

.release-sheet__track-title--work {
    padding-left: var(--gutter-number);
}

.release-sheet__number {
    flex-shrink: 0;
    width: var(--gutter-number);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.release-sheet__work-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
}

.release-sheet__note,
.release-sheet__empty {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.55 var(--font-notes);
}

.release-sheet__empty {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    color: var(--color-muted);
}

.release-sheet__declared {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-4);
}

.release-sheet__declared-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    color: var(--color-muted);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.release-sheet__declared-list {
    display: flex;
    flex-direction: column;
}

.release-sheet__declared-item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    min-height: var(--row-min);
    border-bottom: var(--rule) solid var(--color-rule);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.release-sheet__declared-on {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.release-sheet__iswc {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
}

@container sheet (max-width: 40rem) {
    .release-sheet__fields--track,
    .release-sheet__track-title--work {
        padding-left: 1.75rem;
    }

    .release-sheet__number {
        width: 1.75rem;
    }
}
</style>
