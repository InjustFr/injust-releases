<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { BatchShootView, FootageShootView, SongSummaryView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { useApi } from '../../composables/useApi';
import { useClipImport } from '../../composables/useClipImport';
import { useDayFormat } from '../../composables/useDayFormat';
import { useFootageDialogs } from '../../composables/useFootageDialogs';

const { t } = useI18n();
const api = useApi();
const dialogs = useFootageDialogs();
const clipImport = useClipImport();
const format = useDayFormat();
const formId = useId();

const batches = ref<BatchShootView[]>([]);
const today = ref('');
const shoots = ref<FootageShootView[]>([]);
const songs = ref<SongSummaryView[]>([]);
const choice = ref<string | null>(null);

const open = computed({
    get: () => dialogs.state.choosingTarget,
    set: (value: boolean) => {
        dialogs.state.choosingTarget = value;
    },
});

const shootLabel = (shoot: BatchShootView): string => t('footage.target.shoot', { day: format.value.day(shoot.day, today.value) });

const options = computed<ComboOption[]>(() => [
    ...batches.value.map((shoot) => ({ value: `shoot:${shoot.id}`, label: shootLabel(shoot), hint: t('footage.target.shoots') })),
    ...shoots.value.map((shoot) => ({
        value: `step:${shoot.step.id}`,
        label: clipImport.stepLabel(shoot.step, shoot.release.title),
        hint: t('footage.target.steps'),
    })),
    ...songs.value.map((song) => ({ value: `song:${song.id}`, label: song.title, hint: t('footage.target.songs') })),
]);

watch(open, async (value) => {
    if (!value) {
        return;
    }
    choice.value = null;
    const [footage, list] = await Promise.all([api.get('show-footage', {}).catch(() => null), api.get('list-songs', {}).catch(() => null)]);
    batches.value = footage?.batchShoots ?? [];
    today.value = footage?.today ?? '';
    shoots.value = (footage?.shoots ?? []).filter((shoot) => shoot.step.status !== 'skipped');
    songs.value = list?.songs ?? [];
    const [batch] = batches.value;
    const [shoot] = shoots.value;
    const [song] = songs.value;
    choice.value =
        batch !== undefined
            ? `shoot:${batch.id}`
            : shoot !== undefined
              ? `step:${shoot.step.id}`
              : song !== undefined
                ? `song:${song.id}`
                : null;
});

async function submit(): Promise<void> {
    const value = choice.value;
    if (value === null) {
        return;
    }
    dialogs.state.choosingTarget = false;
    const batch = batches.value.find((entry) => `shoot:${entry.id}` === value);
    if (batch !== undefined) {
        clipImport.onShoot(batch, shootLabel(batch));
        return;
    }
    if (value.startsWith('song:')) {
        const song = songs.value.find((entry) => `song:${entry.id}` === value);
        if (song !== undefined) {
            clipImport.onSong(song);
        }
        return;
    }
    const shoot = shoots.value.find((entry) => `step:${entry.step.id}` === value);
    if (shoot !== undefined) {
        await clipImport.onReleaseStep(shoot.release.id, shoot.step, shoot.release.title);
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('footage.import.target')">
        <form :id="formId" class="clip-target" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('footage.import.target')" :hint="t('footage.import.targetHelp')">
                <BaseCombobox
                    :id="id"
                    v-model="choice"
                    :options="options"
                    :label="t('footage.import.target')"
                    :invalid="invalid"
                    :described-by="describedBy"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :disabled="choice === null">{{
                t('footage.import.next')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.clip-target {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
