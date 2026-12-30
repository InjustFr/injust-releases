<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, ShootPreviewView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { initialShoot, shootCounts } from '../../../domain/publishing/shoot';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { useSelection } from '../../composables/useSelection';
import { useToday } from '../../../application/useToday';

const { t } = useI18n();
const api = useApi();
const format = useDayFormat();
const today = useToday();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const formId = useId();

const day = ref<DayString | null>(null);
const preview = ref<ShootPreviewView | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);
let run = 0;

const videos = computed(() => preview.value?.videos ?? []);
const ticked = useSelection(() => videos.value.map((video) => video.key));
const counts = computed(() => shootCounts(videos.value, new Set(ticked.keys.value)));

const open = computed({
    get: () => dialogs.state.shooting !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.shooting = null;
        }
    },
});

const seriesId = computed(() => dialogs.state.shooting?.series?.id ?? null);
const title = computed(() => {
    const series = dialogs.state.shooting?.series;
    return series === null || series === undefined
        ? t('publishing.shoot.dialogTitle')
        : t('publishing.shoot.dialogTitleSeries', { series: series.name });
});

const message = (failure: unknown): string =>
    failure instanceof Error && failure.message !== '' ? failure.message : t('common.unexpected');

watch(open, (value) => {
    if (value) {
        error.value = null;
        day.value = today.value;
        void load(today.value);
    }
});

watch(day, (chosen, before) => {
    if (open.value && chosen !== before) {
        void load(chosen);
    }
});

async function load(chosen: DayString | null): Promise<void> {
    run += 1;
    const mine = run;
    preview.value = null;
    ticked.clear();
    if (chosen === null) {
        return;
    }
    error.value = null;
    try {
        const found = await api.get('preview-shoot', { day: chosen, seriesId: seriesId.value });
        if (mine === run) {
            preview.value = found;
            ticked.replace([...initialShoot(found.videos, found.size)]);
        }
    } catch (failure) {
        if (mine === run) {
            error.value = message(failure);
        }
    }
}

const label = (video: ShootPreviewView['videos'][number]): string =>
    `${format.value.day(video.day, today.value)}, ${video.song?.title ?? actions.kindName(video)}`;

const note = (video: ShootPreviewView['videos'][number]): string | null =>
    video.status === 'done' ? t('publishing.shoot.posted') : video.missed ? t('publishing.shoot.missed') : null;

async function submit(): Promise<void> {
    const chosen = day.value;
    const keys = ticked.keys.value;
    if (chosen === null || keys.length === 0 || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.markShoot(chosen, keys);
        open.value = false;
    } catch (failure) {
        error.value = message(failure);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="large" :title="title">
        <form :id="formId" class="mark-shoot" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.shoot.day')" :error="error">
                <BaseDatePicker :id="id" v-model="day" :invalid="invalid" :described-by="describedBy" />
            </FormField>
            <p class="mark-shoot__lede">{{ t('publishing.shoot.dialogLede') }}</p>
            <p v-if="preview !== null && videos.length === 0" class="mark-shoot__note">{{ t('publishing.shoot.none') }}</p>
            <template v-else-if="preview !== null">
                <div class="mark-shoot__bar">
                    <p class="mark-shoot__counts" role="status">
                        {{ t('publishing.shoot.ticked', { n: counts.n }, counts.n) }}
                        {{ t('publishing.shoot.split', { posted: counts.posted, toCut: counts.toCut }) }}
                    </p>
                    <BaseButton variant="ghost" size="compact" @click="counts.n === videos.length ? ticked.clear() : ticked.all()">{{
                        counts.n === videos.length ? t('common.selectNone') : t('common.selectAll')
                    }}</BaseButton>
                </div>
                <ul class="mark-shoot__videos" role="list">
                    <li v-for="video in videos" :key="video.key" class="mark-shoot__video" @click.capture="ticked.capture">
                        <BaseCheckbox
                            :model-value="ticked.has(video.key)"
                            :label="label(video)"
                            @update:model-value="ticked.set(video.key, $event)"
                        />
                        <span v-if="note(video) !== null" class="mark-shoot__note">{{ note(video) }}</span>
                    </li>
                </ul>
            </template>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="counts.n === 0">{{
                t('publishing.shoot.submit', { n: counts.n }, counts.n)
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.mark-shoot {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.mark-shoot__lede,
.mark-shoot__counts {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.mark-shoot__bar {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
}

.mark-shoot__videos {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
}

.mark-shoot__video {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.mark-shoot__note {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}
</style>
