<script setup lang="ts">
import { fileSource } from '../../../domain/stats/platforms';
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatPeriod, StatsImportPreviewFileView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import { translateError } from '../../../domain/errors/translateError';
import { localToday } from '../../../domain/dates/days';
import { STAT_PERIODS } from '../../../domain/stats/figures';
import { fileKey, isImportable, westernCount, type ImportChoice } from '../../../domain/stats/importDialog';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatsImport } from '../../../application/useStatsImport';
import { useStatText } from '../../../application/useStatText';
import { translatorOf } from '../../../application/useTranslator';

const i18n = useI18n();
const { t } = i18n;
const translator = translatorOf({ t: (key, params) => t(key, params), te: (key) => i18n.te(key) });
const format = useDayFormat();
const text = useStatText();
const statsImport = useStatsImport();
const { files, requests, canImport, update, submit } = statsImport;

const open = computed({
    get: () => statsImport.state.open,
    set: (value: boolean) => {
        if (!value) {
            statsImport.close();
        }
    },
});

watch(
    () => statsImport.state.opened,
    () => statsImport.read(),
);

const phase = computed(() => statsImport.state.phase);
const failure = computed(() => statsImport.state.failure);
const western = computed(() => westernCount(files.value));
const songOptions = computed<ComboOption[]>(() =>
    (statsImport.state.preview?.songs ?? []).map((song) => ({ value: song.id, label: song.title })),
);
const periodOptions = computed<SelectOption<StatPeriod>[]>(() =>
    STAT_PERIODS.map((period) => ({ value: period, label: text.periodName(period) })),
);
const choiceOf = (file: StatsImportPreviewFileView): ImportChoice | null => statsImport.state.choices.get(fileKey(file)) ?? null;

const nameOf = (file: StatsImportPreviewFileView): string => (file.entry === null ? file.name : `${file.name} › ${file.entry}`);

function statusOf(file: StatsImportPreviewFileView): string | null {
    if (file.refusal !== null) {
        return translateError(file.refusal, translator);
    }
    if (file.alreadyImportedOn !== null) {
        return t('stats.dialog.already', { date: format.value.dayYear(localToday(new Date(file.alreadyImportedOn))) });
    }
    return null;
}

function countsOf(file: StatsImportPreviewFileView): string {
    const counts = file.counts;
    const term = (key: 'rows' | 'new' | 'updated' | 'unmatched' | 'notVideo', n: number): string =>
        t(`stats.dialog.countTerms.${key}`, { n: format.value.number(n) }, n);
    const rows = term('rows', counts.rows);
    const terms = (['new', 'updated', 'unmatched', 'notVideo'] as const)
        .filter((key) => counts[key] > 0)
        .map((key) => term(key, counts[key]));
    return terms.length === 0 ? t('stats.dialog.countsRows', { rows }) : t('stats.dialog.counts', { rows, terms: terms.join(', ') });
}

function asOf(file: StatsImportPreviewFileView): DayString | null {
    return choiceOf(file)?.asOf ?? null;
}

function setAsOf(file: StatsImportPreviewFileView, value: DayString | null): void {
    if (value !== null) {
        update(file, { asOf: value });
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="wide" :title="t('stats.dialog.title')">
        <div class="stats-import">
            <p v-if="phase === 'reading'" class="stats-import__status" role="status">{{ t('stats.dialog.reading') }}</p>
            <p v-else-if="phase === 'failed'" class="stats-import__failure" role="alert">{{ failure }}</p>
            <template v-else>
                <p class="stats-import__lede">{{ t('stats.dialog.lede', { n: files.length }, files.length) }}</p>
                <ul class="stats-import__files" role="list">
                    <li v-for="file in files" :key="fileKey(file)" class="stats-import__file">
                        <div class="stats-import__title">
                            <span class="stats-import__name">{{ nameOf(file) }}</span>
                            <span v-if="file.format !== null" class="stats-import__format">{{ t(`stats.format.${file.format}`) }}</span>
                        </div>
                        <p v-if="statusOf(file) !== null" class="stats-import__note">{{ statusOf(file) }}</p>
                        <p v-if="file.setAside" class="stats-import__note">
                            {{
                                t('stats.dialog.setAside', {
                                    platform: t(`stats.source.${fileSource(file.format ?? '')}`),
                                })
                            }}
                        </p>
                        <template v-if="isImportable(file)">
                            <div class="stats-import__fields">
                                <div v-if="file.needsSong" class="stats-import__field stats-import__field--song">
                                    <span class="stats-import__label">{{ t('stats.dialog.song') }}</span>
                                    <BaseCombobox
                                        :model-value="choiceOf(file)?.songId ?? null"
                                        :options="songOptions"
                                        :label="t('stats.dialog.song')"
                                        :placeholder="t('stats.dialog.chooseSong')"
                                        :invalid="(choiceOf(file)?.songId ?? null) === null"
                                        :empty="t('stats.dialog.noSong')"
                                        @update:model-value="update(file, { songId: $event })"
                                    />
                                </div>
                                <div class="stats-import__field">
                                    <span class="stats-import__label">{{ t('stats.dialog.asOf') }}</span>
                                    <BaseDatePicker :model-value="asOf(file)" @update:model-value="setAsOf(file, $event)" />
                                </div>
                                <div v-if="file.format === 's4a_songs'" class="stats-import__field">
                                    <span class="stats-import__label">{{ t('stats.dialog.period') }}</span>
                                    <BaseSelect
                                        :model-value="choiceOf(file)?.period ?? 'unknown'"
                                        :options="periodOptions"
                                        :label="t('stats.dialog.period')"
                                        @update:model-value="update(file, { period: $event })"
                                    />
                                </div>
                            </div>
                            <p class="stats-import__counts tnum">{{ countsOf(file) }}</p>
                            <p v-if="file.dayFirst" class="stats-import__note">{{ t('stats.dialog.dayFirst') }}</p>
                            <p v-if="file.unreadableValues > 0" class="stats-import__note">
                                {{ t('stats.dialog.unreadable', { n: format.number(file.unreadableValues) }, file.unreadableValues) }}
                            </p>
                        </template>
                    </li>
                </ul>
                <p v-if="western > 0" class="stats-import__note">{{ t('stats.dialog.western') }}</p>
            </template>
        </div>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" :loading="phase === 'importing'" :disabled="!canImport" @click="submit">{{
                requests.length === 0 ? t('stats.dialog.nothing') : t('stats.dialog.submit', { n: requests.length }, requests.length)
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.stats-import {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.stats-import__lede,
.stats-import__status {
    font: 400 var(--notes) / 1.55 var(--font-notes);
}

.stats-import__failure {
    font: 400 var(--notes) / 1.55 var(--font-notes);
}

.stats-import__files {
    display: flex;
    flex-direction: column;
}

.stats-import__file {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.stats-import__file:first-child {
    border-top: none;
    padding-top: 0;
}

.stats-import__title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-1) var(--space-4);
}

.stats-import__name {
    min-width: 0;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stats-import__format {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
}

.stats-import__fields {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-3) var(--space-4);
}

.stats-import__field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 11rem;
}

.stats-import__field--song {
    flex: 1 1 14rem;
}

.stats-import__label {
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.3 var(--font-sleeve);
}

.stats-import__counts {
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.stats-import__note {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
