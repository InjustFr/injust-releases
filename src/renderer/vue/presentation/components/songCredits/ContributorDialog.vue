<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContributorRequest } from '../../../../../contract/channels';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';
import FieldError from '../ui/FieldError.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import { useApi } from '../../../application/useApi';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useToast } from '../../../application/useToast';
import { CODE_INPUT_MAX, CREDITED_NAME_MAX, LEGAL_NAME_MAX } from '../../../domain/forms/limits';

type Field = 'creditedName' | 'legalName' | 'isSelf' | 'ipi' | 'coad';

const FIELD_OF: Readonly<Record<string, Field>> = {
    'contributor.duplicate_name': 'creditedName',
    'contributor.empty_name': 'creditedName',
    'contributor.short_legal_name': 'legalName',
    'contributor.self_taken': 'isSelf',
    'contributor.invalid_ipi': 'ipi',
    'contributor.invalid_coad': 'coad',
};

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useSheetDialogs();
const formId = useId();
const selfId = useId();
const memberId = useId();

const creditedName = ref('');
const legalName = ref('');
const isSelf = ref(false);
const sacemMember = ref(false);
const ipi = ref('');
const coad = ref('');
const saving = ref(false);
const fields = useFieldErrors<Field>((error) => FIELD_OF[error.type] ?? null);

const target = computed(() => dialogs.state.contributor);
const editing = computed(() => target.value?.contributor ?? null);

function close(id: string | null): void {
    const current = target.value;
    dialogs.state.contributor = null;
    current?.resolve?.(id);
}

const open = computed({
    get: () => target.value !== null,
    set: (value: boolean) => {
        if (!value) {
            close(null);
        }
    },
});

watch(
    target,
    (current) => {
        fields.clear();
        if (current === null) {
            return;
        }
        const person = current.contributor;
        creditedName.value = current.name;
        legalName.value = person?.legalName ?? '';
        isSelf.value = current.isSelf;
        sacemMember.value = person?.sacemMember ?? false;
        ipi.value = person?.ipi ?? '';
        coad.value = person?.coad ?? '';
    },
    { immediate: true },
);

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

async function save(): Promise<void> {
    const current = target.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    const request: ContributorRequest = {
        creditedName: creditedName.value,
        legalName: blankToNull(legalName.value),
        isSelf: isSelf.value,
        sacemMember: sacemMember.value,
        ipi: blankToNull(ipi.value),
        coad: blankToNull(coad.value),
    };
    try {
        const person = current.contributor;
        if (person === null) {
            const view = await api.change('create-contributor', request);
            const created = view.contributors.find((candidate) => candidate.id === view.created);
            close(view.created);
            toast.success(t('songCredits.contributor.toast.added', { name: created?.creditedName ?? request.creditedName }));
            return;
        }
        const before: ContributorRequest & { id: string } = {
            id: person.id,
            creditedName: person.creditedName,
            legalName: person.legalName,
            isSelf: person.isSelf,
            sacemMember: person.sacemMember,
            ipi: person.ipi,
            coad: person.coad,
        };
        await api.change('edit-contributor', { id: person.id, ...request });
        close(person.id);
        toast.success(t('songCredits.contributor.toast.saved', { name: request.creditedName.trim() }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('edit-contributor', before)
                    .then(() => undefined)
                    .catch((error: unknown) => {
                        toast.failure(error, t('common.unexpected'));
                    }),
        });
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
    <BaseModal
        v-model:open="open"
        width="wide"
        :title="
            editing === null ? t('songCredits.contributor.newTitle') : t('songCredits.contributor.title', { name: editing.creditedName })
        "
    >
        <form :id="formId" class="contributor-dialog" novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('songCredits.contributor.credited')"
                :error="fields.of('creditedName')"
                :hint="t('songCredits.contributor.creditedHelp')"
            >
                <TextInput
                    :id="id"
                    v-model="creditedName"
                    data-field="creditedName"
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
                <TextInput
                    :id="id"
                    v-model="legalName"
                    data-field="legalName"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="LEGAL_NAME_MAX"
                />
            </FormField>
            <div class="contributor-dialog__switches">
                <label class="contributor-dialog__switch" :for="selfId">
                    <BaseSwitch :id="selfId" v-model="isSelf" />
                    <span>{{ t('songCredits.contributor.isSelf') }}</span>
                </label>
                <FieldError v-if="fields.of('isSelf') !== null">{{ fields.of('isSelf') }}</FieldError>
                <label class="contributor-dialog__switch" :for="memberId">
                    <BaseSwitch :id="memberId" v-model="sacemMember" />
                    <span>{{ t('songCredits.contributor.member') }}</span>
                </label>
            </div>
            <div class="contributor-dialog__codes">
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('songCredits.contributor.ipi')"
                    :error="fields.of('ipi')"
                    :hint="t('songCredits.contributor.ipiHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="ipi"
                        data-field="ipi"
                        inputmode="numeric"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="CODE_INPUT_MAX"
                    />
                </FormField>
                <FormField
                    v-slot="{ id, describedBy, invalid }"
                    :label="t('songCredits.contributor.coad')"
                    :error="fields.of('coad')"
                    :hint="t('songCredits.contributor.coadHelp')"
                >
                    <TextInput
                        :id="id"
                        v-model="coad"
                        data-field="coad"
                        inputmode="numeric"
                        :invalid="invalid"
                        :described-by="describedBy"
                        :maxlength="CODE_INPUT_MAX"
                    />
                </FormField>
            </div>
            <p class="contributor-dialog__privacy">{{ t('songCredits.contributor.privacy') }}</p>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{
                editing === null ? t('songCredits.contributor.add') : t('songCredits.contributor.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.contributor-dialog {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.contributor-dialog__switches {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.contributor-dialog__switch {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    cursor: pointer;
}

.contributor-dialog__codes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--space-4);
}

.contributor-dialog__privacy {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
