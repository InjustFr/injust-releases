<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { useSongPage } from '../../../application/useSongPage';

const { t } = useI18n();
const page = useSongPage();
const formId = useId();

const stageId = ref<string | null>(null);
const saving = ref(false);

const file = computed(() => page.attaching.value);
const open = computed({
    get: () => file.value !== null,
    set: (value: boolean) => {
        if (!value) {
            page.attaching.value = null;
        }
    },
});

const stages = computed(() => page.song.value?.stages ?? []);
const options = computed<SelectOption<string | null>[]>(() =>
    stages.value.map((stage) => ({
        value: stage.id,
        label: t('files.attach.option', { n: stage.position + 1, stage: page.stageTitle(stage) }),
    })),
);

watch(file, (current) => {
    stageId.value =
        current === null ? null : (stages.value.find((stage) => stage.status === 'in_progress')?.id ?? stages.value[0]?.id ?? null);
});

async function submit(): Promise<void> {
    const current = file.value;
    const stage = stages.value.find((candidate) => candidate.id === stageId.value);
    if (current === null || stage === undefined || saving.value) {
        return;
    }
    saving.value = true;
    try {
        if (await page.attach(current, stage)) {
            open.value = false;
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="file === null ? '' : t('files.attach.title', { name: file.label ?? file.name })">
        <form :id="formId" class="attach-link" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id }" :label="t('files.attach.label')">
                <BaseSelect :id="id" v-model="stageId" :options="options" :label="t('files.attach.label')" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="stageId === null">{{
                t('files.attach.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.attach-link {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
