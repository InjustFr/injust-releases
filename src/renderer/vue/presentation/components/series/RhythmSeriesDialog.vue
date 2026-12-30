<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { rhythmChoices } from '../../../domain/series/list';
import { useSeriesActions } from '../../../application/useSeriesActions';
import { useSeriesDialogs } from '../../../application/useSeriesDialogs';

const { t } = useI18n();
const dialogs = useSeriesDialogs();
const actions = useSeriesActions();
const formId = useId();

const chosen = ref<string | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const list = computed(() => dialogs.state.rhythm);
const open = computed({
    get: () => list.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.rhythm = null;
        }
    },
});

watch(list, (current) => {
    error.value = null;
    chosen.value = current?.rhythmSeries?.id ?? null;
});

const options = computed<SelectOption<string | null>[]>(() => [
    { value: null, label: t('series.rhythm.none') },
    ...rhythmChoices(list.value?.series ?? [])
        .filter((series) => series.videos.length === 1)
        .map((series) => ({ value: series.id, label: series.name })),
]);

async function submit(): Promise<void> {
    const current = list.value;
    if (current === null || saving.value) {
        return;
    }
    if (chosen.value === (current.rhythmSeries?.id ?? null)) {
        open.value = false;
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.feedRhythm(current, chosen.value);
        open.value = false;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('series.rhythm.title')" focus=".select">
        <form :id="formId" class="rhythm-series" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy }" :label="t('series.rhythm.field')" :error="error" :hint="t('series.rhythm.help')">
                <BaseSelect
                    :id="id"
                    v-model="chosen"
                    :options="options"
                    :label="t('series.rhythm.field')"
                    :aria-describedby="describedBy"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('series.rhythm.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.rhythm-series {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
