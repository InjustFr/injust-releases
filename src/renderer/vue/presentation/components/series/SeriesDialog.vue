<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PostKind } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseNumberField from '../ui/BaseNumberField.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import NotesInput from '../ui/NotesInput.vue';
import TextInput from '../ui/TextInput.vue';
import SeriesCadenceFields from './SeriesCadenceFields.vue';
import SeriesVideosFields from './SeriesVideosFields.vue';
import { addDays } from '../../../domain/dates/days';
import { firstVideoDay } from '../../../domain/series/videos';
import { SERIES_NAME_MAX, SERIES_PREMISE_MAX, SERIES_RULES_MAX } from '../../../domain/forms/limits';
import { kindGroups, kindNameKey } from '../../../domain/publishing/kinds';
import { SHOOT_BATCH_MAX, SHOOT_BATCH_MIN } from '../../../domain/publishing/settings';
import { blankSeriesForm, createRequest, editRequest, seriesFormOf, showsCadence, type SeriesForm } from '../../../domain/series/form';
import { PILOT_EPISODES, SERIES_EVERY_MAX } from '../../../domain/series/rules';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSeriesActions } from '../../../application/useSeriesActions';
import { useSeriesDialogs } from '../../../application/useSeriesDialogs';
import { useToast } from '../../../application/useToast';
import { useToday } from '../../../application/useToday';

type Field = 'name' | 'premise' | 'rules' | 'videos' | 'videosPerShoot' | 'everyDays' | 'firstOn';

const FIELD_OF: Record<string, Field> = {
    'series.name_taken': 'name',
    'series.name_empty': 'name',
    'series.shoot_size_out_of_range': 'videosPerShoot',
    'series.day_out_of_range': 'firstOn',
    'series.cadence_out_of_range': 'everyDays',
    'series.video_outside_cadence': 'everyDays',
    'series.videos_invalid': 'videos',
    'series.videos_feed_rhythm': 'videos',
};

const { t } = useI18n();
const dialogs = useSeriesDialogs();
const actions = useSeriesActions();
const toast = useToast();
const today = useToday();
const formId = useId();
const fields = useFieldErrors<Field>((error) => FIELD_OF[error.type] ?? null);

const form = ref<SeriesForm>(blankSeriesForm(today.value));
const initial = ref<SeriesForm>(blankSeriesForm(today.value));
const saving = ref(false);

const editing = computed(() => dialogs.state.editing);
const open = computed({
    get: () => dialogs.state.creating || editing.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.creating = false;
            dialogs.state.editing = null;
        }
    },
});
const cadence = computed(() => (editing.value === null ? true : showsCadence(editing.value)));
const rhythm = computed(() => editing.value?.feedsRhythm ?? false);
const cadenceMissing = computed(() => cadence.value && !rhythm.value && (form.value.everyDays === null || form.value.firstOn === null));
const shift = computed(() => firstVideoDay(form.value.videos) - 1);
const from = computed({
    get: () => (form.value.firstOn === null ? null : addDays(form.value.firstOn, shift.value)),
    set: (value: DayString | null) => {
        form.value.firstOn = value === null ? null : addDays(value, -shift.value);
    },
});
const everyDays = computed(() => form.value.everyDays ?? 1);
const outside = computed(
    () => !rhythm.value && form.value.videos.some((video) => video.day - shift.value > (form.value.everyDays ?? SERIES_EVERY_MAX)),
);
const rhythmKind = computed({
    get: () => form.value.videos[0]?.kind ?? null,
    set: (kind: PostKind | null) => {
        form.value.videos = [{ day: 1, kind }];
    },
});
const title = computed(() =>
    editing.value === null ? t('series.dialog.newTitle') : t('series.dialog.editTitle', { name: editing.value.name }),
);

watch(open, (value) => {
    if (!value) {
        return;
    }
    fields.clear();
    const current = editing.value;
    initial.value = current === null ? blankSeriesForm(today.value) : seriesFormOf(current, today.value);
    form.value = { ...initial.value };
});

const kindOptions = computed<SelectOption<PostKind | null>[]>(() => [
    { value: null, label: t('series.dialog.noKind') },
    ...kindGroups(null).flatMap((group) =>
        group.kinds.map((key) => ({ value: key, label: t(kindNameKey(key)), group: t(`publishing.kindGroup.${group.key}`) })),
    ),
]);

async function submit(): Promise<void> {
    if (saving.value) {
        return;
    }
    const current = editing.value;
    const created = current === null ? createRequest(form.value) : null;
    if (form.value.videosPerShoot === null || cadenceMissing.value || outside.value || (current === null && created === null)) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        if (current !== null) {
            await actions.save(current, editRequest(current, initial.value, form.value));
        } else if (created !== null) {
            await actions.create(created);
        }
        open.value = false;
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title">
        <form :id="formId" class="series-dialog" novalidate @submit.prevent="submit">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('series.dialog.name')"
                :error="fields.of('name')"
                :hint="t('series.dialog.nameHelp')"
            >
                <TextInput :id="id" v-model="form.name" :invalid="invalid" :described-by="describedBy" :maxlength="SERIES_NAME_MAX" />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('series.dialog.premise')"
                :error="fields.of('premise')"
                :hint="t('series.dialog.premiseHelp')"
            >
                <TextInput :id="id" v-model="form.premise" :invalid="invalid" :described-by="describedBy" :maxlength="SERIES_PREMISE_MAX" />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('series.dialog.rules')"
                :error="fields.of('rules')"
                :hint="t('series.dialog.rulesHelp')"
            >
                <NotesInput :id="id" v-model="form.rules" :invalid="invalid" :described-by="describedBy" :maxlength="SERIES_RULES_MAX" />
            </FormField>
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('series.dialog.perShoot')" :error="fields.of('videosPerShoot')">
                <BaseNumberField
                    :id="id"
                    v-model="form.videosPerShoot"
                    field="videosPerShoot"
                    :min="SHOOT_BATCH_MIN"
                    :max="SHOOT_BATCH_MAX"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :decrement-label="t('series.dialog.fewerVideos')"
                    :increment-label="t('series.dialog.moreVideos')"
                />
            </FormField>
            <template v-if="rhythm">
                <FormField v-slot="{ id, describedBy }" :label="t('series.dialog.kind')">
                    <BaseSelect
                        :id="id"
                        v-model="rhythmKind"
                        :options="kindOptions"
                        :label="t('series.dialog.kind')"
                        :aria-describedby="describedBy"
                    />
                </FormField>
                <p class="series-dialog__rhythm">
                    {{ t('series.dialog.rhythm', { n: dialogs.state.rhythmEveryDays }, dialogs.state.rhythmEveryDays) }}
                </p>
            </template>
            <template v-else>
                <SeriesCadenceFields
                    v-if="cadence"
                    v-model:every-days="form.everyDays"
                    v-model:first-on="from"
                    :every-error="fields.of('everyDays')"
                    :day-error="fields.of('firstOn')"
                    :day-label="t('series.dialog.from')"
                />
                <p v-else class="series-dialog__rhythm">{{ t('series.dialog.noCadence') }}</p>
                <SeriesVideosFields
                    v-model="form.videos"
                    :every-days="everyDays"
                    :first-on="cadence ? form.firstOn : null"
                    :kinds="kindOptions"
                    :error="fields.of('videos')"
                />
                <BaseCheckbox v-if="editing === null" v-model="form.pilot" :label="t('series.dialog.pilot', { n: PILOT_EPISODES })" />
            </template>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton
                variant="primary"
                type="submit"
                :form="formId"
                :loading="saving"
                :disabled="cadenceMissing || outside || form.videosPerShoot === null"
                >{{ editing === null ? t('series.dialog.create') : t('series.dialog.save') }}</BaseButton
            >
        </template>
    </BaseModal>
</template>

<style scoped>
.series-dialog {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.series-dialog__rhythm {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
