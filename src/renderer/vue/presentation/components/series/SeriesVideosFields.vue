<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SeriesVideoRequest } from '../../../../../contract/channels';
import type { DayString, PostKind } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { firstVideoDay, freeDays, nextFreeDay, videoDay } from '../../../domain/series/videos';
import { useVideoDay } from '../../../application/useVideoDay';

const props = defineProps<{
    everyDays: number;
    firstOn: DayString | null;
    kinds: SelectOption<PostKind | null>[];
    error: string | null;
}>();
const videos = defineModel<SeriesVideoRequest[]>({ required: true });

const { t } = useI18n();
const dayText = useVideoDay();
const root = useTemplateRef<HTMLElement>('root');

const first = computed(() => firstVideoDay(videos.value));
const full = computed(() => videos.value.length >= props.everyDays);

const label = (day: number): string => dayText(videoDay(day, first.value, props.everyDays, props.firstOn), props.everyDays);
const outside = (day: number): boolean => day - first.value + 1 > props.everyDays;
const dayOptions = (day: number): SelectOption<string>[] =>
    [day, ...(day === first.value ? [] : freeDays(videos.value, props.everyDays))]
        .sort((a, b) => a - b)
        .map((value) => ({ value: String(value), label: label(value) }));

async function focusRow(index: number): Promise<void> {
    await nextTick();
    root.value?.querySelectorAll('[data-series-video]')[index]?.querySelector<HTMLElement>('button')?.focus();
}

function set(index: number, change: Partial<SeriesVideoRequest>): void {
    videos.value = videos.value.map((video, at) => (at === index ? { ...video, ...change } : video));
}

function add(): void {
    const day = nextFreeDay(videos.value, props.everyDays);
    if (day !== null) {
        const added = videos.value.length;
        videos.value = [...videos.value, { day, kind: null }];
        void focusRow(added);
    }
}

function remove(index: number): void {
    videos.value = videos.value.filter((_, at) => at !== index);
    void focusRow(Math.max(0, index - 1));
}
</script>

<template>
    <fieldset ref="root" class="series-videos">
        <legend class="series-videos__legend">{{ t('series.videos.legend') }}</legend>
        <div v-for="(video, index) in videos" :key="index" class="series-videos__row" data-series-video>
            <FormField
                v-slot="{ id, describedBy }"
                :label="t('series.videos.day', { n: index + 1 })"
                :error="outside(video.day) ? t('series.videos.outside', { n: everyDays }, everyDays) : null"
            >
                <BaseSelect
                    :id="id"
                    :model-value="String(video.day)"
                    :options="dayOptions(video.day)"
                    :label="t('series.videos.day', { n: index + 1 })"
                    :aria-describedby="describedBy"
                    @update:model-value="set(index, { day: Number($event) })"
                />
            </FormField>
            <BaseButton
                v-if="videos.length > 1"
                size="compact"
                class="series-videos__remove"
                :aria-label="t('series.videos.removeNamed', { n: index + 1 })"
                @click="remove(index)"
                >{{ t('series.videos.remove') }}</BaseButton
            >
            <FormField v-slot="{ id, describedBy }" class="series-videos__kind" :label="t('series.videos.kind', { n: index + 1 })">
                <BaseSelect
                    :id="id"
                    :model-value="video.kind"
                    :options="kinds"
                    :label="t('series.videos.kind', { n: index + 1 })"
                    :aria-describedby="describedBy"
                    @update:model-value="set(index, { kind: $event })"
                />
            </FormField>
        </div>
        <p v-if="error !== null" class="series-videos__error" role="alert">{{ error }}</p>
        <BaseButton size="compact" :disabled="full" @click="add">{{ t('series.videos.add') }}</BaseButton>
    </fieldset>
</template>

<style scoped>
.series-videos {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
}

.series-videos__legend {
    margin-bottom: var(--space-2);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}

.series-videos__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: var(--space-3);
    width: 100%;
}

.series-videos__remove {
    grid-column: 2;
    margin-top: calc(var(--text-ui) * 1.4 + var(--space-2));
}

.series-videos__kind {
    grid-column: 1 / -1;
}

.series-videos__row :deep(.select) {
    width: 100%;
    min-width: 0;
}

.series-videos__error {
    color: var(--color-danger);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
}
</style>
