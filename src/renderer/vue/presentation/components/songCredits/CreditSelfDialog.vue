<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContributorView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useToast } from '../../../application/useToast';
import { CREDITED_NAME_MAX, LEGAL_NAME_MAX } from '../../../domain/forms/limits';
import { SELF_ROLES, type SelfRole } from '../../../domain/songCredits/draft';

const props = defineProps<{ self: ContributorView | null; artistName: string | null; instrumental: boolean }>();
const emit = defineEmits<{ apply: [selfId: string, roles: SelfRole[]] }>();
const open = defineModel<boolean>('open', { required: true });

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const formId = useId();

const creditedName = ref('');
const legalName = ref('');
const ticked = reactive<Record<SelfRole, boolean>>(Object.fromEntries(SELF_ROLES.map((role) => [role, true])) as Record<SelfRole, boolean>);
const saving = ref(false);
const fields = useFieldErrors<'creditedName' | 'legalName'>((error) =>
    error.type === 'contributor.short_legal_name' ? 'legalName' : error.type.startsWith('contributor.') ? 'creditedName' : null,
);

const roles = computed(() => SELF_ROLES.filter((role) => !(props.instrumental && role === 'lyrics')));

watch(
    open,
    (value) => {
        if (!value) {
            return;
        }
        fields.clear();
        creditedName.value = props.artistName ?? '';
        legalName.value = '';
        for (const role of SELF_ROLES) {
            ticked[role] = true;
        }
    },
    { immediate: true },
);

async function apply(): Promise<void> {
    if (saving.value) {
        return;
    }
    const chosen = roles.value.filter((role) => ticked[role]);
    if (props.self !== null) {
        emit('apply', props.self.id, chosen);
        open.value = false;
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        const view = await api.change('create-contributor', {
            creditedName: creditedName.value,
            legalName: legalName.value.trim() === '' ? null : legalName.value.trim(),
            isSelf: true,
            sacemMember: false,
            ipi: null,
            coad: null,
        });
        if (view.created !== null) {
            emit('apply', view.created, chosen);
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
    <BaseModal v-model:open="open" :title="t('songCredits.selfTitle')">
        <form :id="formId" class="credit-self" novalidate @submit.prevent="apply">
            <template v-if="self === null">
                <p class="credit-self__lede">{{ t('songCredits.selfWho') }} {{ t('songCredits.selfWhoHelp') }}</p>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('songCredits.contributor.credited')"
                    :error="fields.of('creditedName')"
                    :hint="t('songCredits.contributor.creditedHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="creditedName"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="CREDITED_NAME_MAX"
                    />
                </FormField>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('songCredits.contributor.legal')"
                    :error="fields.of('legalName')"
                    :hint="t('songCredits.contributor.legalHelp')"
                >
                    <TextInput :id="id" v-model="legalName" :invalid="invalid" :described-by="describedBy" :maxlength="LEGAL_NAME_MAX" />
                </FormField>
            </template>
            <p class="credit-self__lede">{{ t('songCredits.selfLede') }}</p>
            <div class="credit-self__roles" role="group" :aria-label="t('songCredits.selfTitle')">
                <BaseCheckbox v-for="role in roles" :key="role" v-model="ticked[role]" :label="t(`songCredits.selfRoles.${role}`)" />
            </div>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('songCredits.selfApply') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.credit-self {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.credit-self__lede {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.credit-self__roles {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}
</style>
