<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Info } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseType } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import TypeCards from './TypeCards.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import type { ReleaseTarget } from '../../../application/useReleaseDialogs';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ release: ReleaseTarget | null }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const formId = useId();

const open = computed({
    get: () => props.release !== null,
    set: (value: boolean) => {
        if (!value) {
            emit('close');
        }
    },
});

const type = ref<ReleaseType>('ep');
const delivered = ref(false);
const saving = ref(false);
const fields = useFieldErrors<'type'>((error) =>
    ['release.has_singles', 'release.only_singles_have_parents', 'release.parent_not_ep_or_album'].includes(error.type) ? 'type' : null,
);

watch(
    () => props.release,
    async (release) => {
        fields.clear();
        delivered.value = false;
        if (release === null) {
            return;
        }
        type.value = release.type;
        try {
            delivered.value = (await api.get('show-release', { id: release.id })).deliveredToDistributor;
        } catch {
            delivered.value = false;
        }
    },
    { immediate: true },
);

async function submit(): Promise<void> {
    const release = props.release;
    if (release === null || saving.value) {
        return;
    }
    if (type.value === release.type) {
        emit('close');
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await api.change('change-release-type', { id: release.id, type: type.value });
        emit('close');
        toast.success(t('release.type.changed', { type: t(`releases.noun.${type.value}`) }));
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
    <BaseModal v-model:open="open" :title="t('release.type.title')" width="wide">
        <form :id="formId" class="change-type" novalidate @submit.prevent="submit">
            <FormField v-slot="{ describedBy }" :label="t('release.new.type')" :error="fields.of('type')" group>
                <TypeCards v-model="type" :label="t('release.new.type')" :described-by="describedBy" />
            </FormField>
            <p v-if="release !== null && type !== release.type" class="change-type__consequence">
                {{ t('release.type.consequence', { type: t(`releases.noun.${type}`) }) }}
            </p>
            <p v-if="delivered && release !== null" class="change-type__notice">
                <Info class="change-type__icon" aria-hidden="true" />
                <span>{{ t('release.p13.type', { title: release.title }) }}</span>
            </p>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('release.type.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.change-type {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.change-type__consequence {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.change-type__notice {
    display: flex;
    gap: var(--space-2);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.change-type__icon {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    margin-top: 0.125rem;
}
</style>
