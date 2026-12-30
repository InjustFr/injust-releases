<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PlanPhase } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseRadioGroup from '../ui/BaseRadioGroup.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { daysBetween } from '../../../domain/dates/days';
import { weekOffsets } from '../../../domain/plan/offsets';
import { PHASE_ORDER } from '../../../domain/plan/weeks';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';
import { STEP_TITLE_MAX } from '../../../domain/forms/limits';

type When = 'weeks' | 'date';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const page = useReleasePage();
const formId = useId();

const title = ref('');
const phase = ref<PlanPhase>('promotion');
const when = ref<When>('weeks');
const offset = ref('0');
const day = ref<DayString | null>(null);
const keep = ref(false);
const saving = ref(false);
const fields = useFieldErrors<'title' | 'when'>((error) =>
    error.type === 'step.empty_title'
        ? 'title'
        : ['step.offset_out_of_range', 'step.needs_release_date', 'shared.invalid_day'].includes(error.type)
          ? 'when'
          : null,
);

const release = computed(() => page.release.value);
const releaseOn = computed(() => release.value?.releaseOn ?? null);
const open = computed({
    get: () => page.dialogs.addingStep,
    set: (value: boolean) => {
        page.dialogs.addingStep = value;
    },
});

const offsets = computed(() => weekOffsets(releaseOn.value));

function defaultOffset(): string {
    const releaseDay = releaseOn.value;
    if (releaseDay === null) {
        return '0';
    }
    const next = offsets.value.find((entry) => entry.day !== null && daysBetween(page.today.value, entry.day) >= 0);
    return String(next?.offsetDays ?? 0);
}

watch(open, (value) => {
    if (!value) {
        return;
    }
    fields.clear();
    title.value = '';
    phase.value = 'promotion';
    when.value = 'weeks';
    offset.value = defaultOffset();
    day.value = null;
    keep.value = false;
});

const phaseOptions = computed<SelectOption<PlanPhase>[]>(() => PHASE_ORDER.map((value) => ({ value, label: t(`plan.phases.${value}`) })));

const offsetOptions = computed<SelectOption<string>[]>(() =>
    offsets.value.map((entry) => {
        const n = Math.abs(entry.weeks);
        const dated = entry.day === null ? null : format.value.day(entry.day, page.today.value);
        let label: string;
        if (entry.weeks === 0) {
            label = dated === null ? t('plan.add.releaseDayNoDate') : t('plan.add.releaseDay', { day: dated });
        } else if (entry.weeks < 0) {
            label = dated === null ? t('plan.add.weeksBeforeNoDate', { n }, n) : t('plan.add.weeksBefore', { n, day: dated }, n);
        } else {
            label = dated === null ? t('plan.add.weeksAfterNoDate', { n }, n) : t('plan.add.weeksAfter', { n, day: dated }, n);
        }
        return { value: String(entry.offsetDays), label };
    }),
);

const whenOptions = computed(() => [
    { value: 'weeks' as const, label: t('plan.add.weeksFromRelease') },
    { value: 'date' as const, label: t('plan.add.onDate') },
]);

const fixed = computed(() => when.value === 'date' && (releaseOn.value === null || keep.value));

async function submit(): Promise<void> {
    const current = release.value;
    if (current === null || saving.value) {
        return;
    }
    if (when.value === 'date' && day.value === null) {
        fields.errors.value = new Map([['when', t('validation.required')]]);
        return;
    }
    saving.value = true;
    fields.clear();
    const before = new Set(current.plan.steps.map((step) => step.id));
    const pinOn = fixed.value ? day.value : null;
    try {
        const added = await api.change('add-plan-step', {
            releaseId: current.id,
            title: title.value,
            phase: phase.value,
            offsetDays: when.value === 'weeks' ? Number(offset.value) : releaseOn.value === null ? 0 : null,
            deadline: when.value === 'date' && releaseOn.value !== null ? day.value : null,
        });
        const created = added.plan.steps.find((step) => !before.has(step.id));
        if (created !== undefined && pinOn !== null) {
            await api.change('pin-plan-step', { stepId: created.id, on: pinOn });
        }
        open.value = false;
        toast.success(t('plan.add.done', { title: title.value.trim() }));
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
    <BaseModal v-model:open="open" :title="t('plan.add.title')">
        <form :id="formId" class="add-step" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('plan.add.name')" :error="fields.of('title')">
                <TextInput :id="id" v-model="title" :invalid="invalid" :described-by="describedBy" :maxlength="STEP_TITLE_MAX" />
            </FormField>
            <FormField v-slot="{ id }" :label="t('plan.add.phase')">
                <BaseSelect :id="id" v-model="phase" :options="phaseOptions" :label="t('plan.add.phase')" />
            </FormField>
            <FormField :label="t('plan.add.when')" :error="fields.of('when')" group>
                <BaseRadioGroup v-model="when" :options="whenOptions" :label="t('plan.add.when')">
                    <template #option="{ value }">
                        <BaseSelect
                            v-if="value === 'weeks'"
                            v-model="offset"
                            :options="offsetOptions"
                            :label="t('plan.add.weeksFromRelease')"
                        />
                        <template v-else>
                            <BaseDatePicker v-model="day" />
                            <BaseCheckbox v-if="releaseOn !== null" v-model="keep" :label="t('plan.add.keepDate')" />
                            <p v-if="fixed && day !== null" class="add-step__note">
                                {{ t('plan.add.fixedNote', { day: format.day(day, page.today.value) }) }}
                            </p>
                        </template>
                    </template>
                </BaseRadioGroup>
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('plan.add.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.add-step {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.add-step__note {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
