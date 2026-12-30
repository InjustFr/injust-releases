<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseType } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import ReleaseDateHint from './ReleaseDateHint.vue';
import TypeCards from './TypeCards.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useToast } from '../../../application/useToast';
import { RELEASE_TITLE_MAX } from '../../../domain/forms/limits';

type Field = 'title' | 'type' | 'releaseOn';

const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const formId = useId();

const title = ref('');
const type = ref<ReleaseType>('single');
const releaseOn = ref<DayString | null>(null);
const saving = ref(false);
const fields = useFieldErrors<Field>((error) =>
    error.type === 'release.empty_title' ? 'title' : error.type === 'shared.invalid_day' ? 'releaseOn' : null,
);

watch(open, (value) => {
    if (value) {
        title.value = '';
        type.value = 'single';
        releaseOn.value = null;
        fields.clear();
    }
});

async function submit(): Promise<void> {
    if (saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        const created = await api.change('create-release', {
            title: title.value,
            type: type.value,
            releaseOn: releaseOn.value,
            tone: null,
        });
        open.value = false;
        toast.success(t('release.new.created', { title: title.value.trim() }));
        await router.push(`/releases/${created.id}`);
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
    <BaseModal v-model:open="open" :title="t('release.new.title')" width="wide">
        <form :id="formId" class="new-release" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.new.name')" :error="fields.of('title')">
                <TextInput :id="id" v-model="title" :invalid="invalid" :described-by="describedBy" :maxlength="RELEASE_TITLE_MAX" />
            </FormField>
            <FormField v-slot="{ describedBy }" :label="t('release.new.type')" :error="fields.of('type')" group>
                <TypeCards v-model="type" :label="t('release.new.type')" :described-by="describedBy" />
            </FormField>
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="`${t('release.new.date')} ${t('common.optional')}`"
                :error="fields.of('releaseOn')"
            >
                <BaseDatePicker :id="id" v-model="releaseOn" :invalid="invalid" :described-by="describedBy" clearable />
                <ReleaseDateHint :day="releaseOn" @use="releaseOn = $event" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('release.new.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.new-release {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}
</style>
