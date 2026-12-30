<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Info } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';
import FormField from '../ui/FormField.vue';
import ReleaseDateHint from './ReleaseDateHint.vue';
import { useApi } from '../../../application/useApi';
import { useConfirm } from '../../../application/useConfirm';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import type { ReleaseTarget } from '../../../application/useReleaseDialogs';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ release: ReleaseTarget | null }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const confirm = useConfirm();
const format = useDayFormat();
const formId = useId();
const switchId = useId();

const open = computed({
    get: () => props.release !== null,
    set: (value: boolean) => {
        if (!value) {
            emit('close');
        }
    },
});

const releaseOn = ref<DayString | null>(null);
const shiftSingles = ref(true);
const detail = ref<ReleaseDetailView | null>(null);
const saving = ref(false);
const fields = useFieldErrors<'releaseOn'>((error) =>
    ['release.single_not_before_parent', 'release.single_shifted_into_past', 'shared.invalid_day'].includes(error.type)
        ? 'releaseOn'
        : null,
);

watch(
    () => props.release,
    async (release) => {
        fields.clear();
        detail.value = null;
        if (release === null) {
            return;
        }
        releaseOn.value = release.releaseOn;
        shiftSingles.value = true;
        try {
            detail.value = await api.get('show-release', { id: release.id });
        } catch {
            detail.value = null;
        }
    },
    { immediate: true },
);

const title = computed(() => (props.release?.releaseOn === null ? t('release.setReleaseDate') : t('release.changeReleaseDate')));
const movable = computed(() => detail.value?.singles.filter((single) => !single.out && single.releaseOn !== null) ?? []);
const canShift = computed(() => props.release?.releaseOn !== null && movable.value.length > 0);

async function save(day: DayString | null): Promise<void> {
    const release = props.release;
    if (release === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        const updated = await api.change('reschedule-release', {
            id: release.id,
            releaseOn: day,
            shiftSingles: canShift.value && shiftSingles.value,
        });
        emit('close');
        if (day === null) {
            toast.success(t('release.date.removed'));
        } else if (release.releaseOn === null) {
            toast.success(t('release.date.set', { dayYear: format.value.dayYear(day), n: updated.plan.steps.length }));
        } else {
            toast.success(t('release.date.moved', { dayYear: format.value.dayYear(day) }));
        }
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}

async function removeDate(): Promise<void> {
    const confirmed = await confirm.ask({
        title: t('confirm.removeDate.title'),
        body: t('confirm.removeDate.body'),
        action: t('confirm.removeDate.action'),
        danger: false,
    });
    if (confirmed) {
        await save(null);
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title">
        <form :id="formId" class="reschedule" novalidate @submit.prevent="save(releaseOn)">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.date.field')" :error="fields.of('releaseOn')">
                <BaseDatePicker :id="id" v-model="releaseOn" :invalid="invalid" :described-by="describedBy" />
                <ReleaseDateHint :day="releaseOn" :past-key="null" @use="releaseOn = $event" />
            </FormField>
            <div v-if="canShift" class="reschedule__switch">
                <label :for="switchId" class="reschedule__switch-label">{{ t('release.date.moveSingles') }}</label>
                <BaseSwitch :id="switchId" v-model="shiftSingles" />
                <p class="reschedule__hint">
                    {{ t('release.date.moveSinglesHint', { singles: format.list(movable.map((single) => single.title)) }, movable.length) }}
                </p>
            </div>
            <p v-if="detail?.deliveredToDistributor" class="reschedule__notice">
                <Info class="reschedule__notice-icon" aria-hidden="true" />
                <span>{{ t('release.p13.date', { title: detail.title }) }}</span>
            </p>
        </form>
        <template v-if="release?.releaseOn !== null" #aside>
            <BaseButton variant="ghost" @click="removeDate">{{ t('release.date.remove') }}</BaseButton>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="releaseOn === null">{{
                title
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.reschedule {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.reschedule__switch {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-3);
}

.reschedule__switch-label {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.reschedule__hint {
    grid-column: 1 / -1;
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.reschedule__notice {
    display: flex;
    gap: var(--space-2);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.reschedule__notice-icon {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    margin-top: 0.125rem;
}
</style>
