<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import NotesInput from '../ui/NotesInput.vue';
import TextInput from '../ui/TextInput.vue';
import FileChip from '../files/FileChip.vue';
import { offsetLabel } from '../../../domain/plan/offsets';
import { isClosedStatus } from '../../../domain/plan/weeks';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useFileActions } from '../../../application/useFileActions';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../../domain/forms/limits';

const i18n = useI18n();
const { t } = i18n;
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const page = useReleasePage();
const fileActions = useFileActions();
const formId = useId();

const title = ref('');
const notes = ref('');
const saving = ref(false);
const fields = useFieldErrors<'title' | 'notes'>((error) => (error.type === 'step.empty_title' ? 'title' : null));

const step = computed(() => page.stepById(page.dialogs.editingStep));
const open = computed({
    get: () => step.value !== null,
    set: (value: boolean) => {
        if (!value) {
            page.dialogs.editingStep = null;
        }
    },
});

watch(
    () => page.dialogs.editingStep,
    () => {
        fields.clear();
        const current = step.value;
        if (current !== null) {
            title.value = current.title ?? '';
            notes.value = current.notes ?? '';
        }
    },
);

const templateTitle = computed(() => {
    const key = step.value?.templateKey ?? null;
    return key === null ? null : t(`steps.${key}.title`);
});
const hint = computed(() => {
    const key = step.value?.templateKey ?? null;
    return key !== null && i18n.te(`steps.${key}.hint`) ? t(`steps.${key}.hint`) : null;
});
const offsetText = computed(() => {
    const current = step.value;
    if (current === null) {
        return '';
    }
    const label = offsetLabel(current.offsetDays);
    return t(label.key, { n: label.n });
});
const due = computed(() => {
    const current = step.value;
    if (current === null) {
        return '';
    }
    return current.deadline === null
        ? t('plan.edit.dueNoDate', { offset: offsetText.value })
        : t('plan.edit.due', { dayYear: format.value.dayYear(current.deadline), offset: offsetText.value });
});
const closed = computed(() => step.value !== null && isClosedStatus(step.value.status));
const releaseOn = computed(() => page.release.value?.releaseOn ?? null);

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value);

async function save(): Promise<void> {
    const current = step.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await api.change('edit-plan-step', {
            stepId: current.id,
            title: current.templateKey === null ? title.value : blankToNull(title.value),
            notes: blankToNull(notes.value),
        });
        page.dialogs.editingStep = null;
        toast.success(t('plan.edit.saved', { title: blankToNull(title.value) ?? templateTitle.value ?? '' }));
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}

function move(): void {
    const current = step.value;
    if (current === null) {
        return;
    }
    page.dialogs.editingStep = null;
    page.dialogs.movingStep = current.id;
}

async function togglePin(): Promise<void> {
    const current = step.value;
    if (current === null) {
        return;
    }
    await (current.pinnedOn === null ? page.pinStep(current) : page.unpinStep(current));
}

async function skipOrReopen(): Promise<void> {
    const current = step.value;
    if (current === null) {
        return;
    }
    await page.setStepStatus(current, closed.value ? 'todo' : 'skipped');
}

async function remove(): Promise<void> {
    const current = step.value;
    if (current === null) {
        return;
    }
    page.dialogs.editingStep = null;
    await page.deleteStep(current);
}

const fileContext = computed(() => ({ owner: step.value === null ? '' : page.stepTitle(step.value), cover: false }));
</script>

<template>
    <BaseModal v-model:open="open" :title="t('plan.edit.title')">
        <form v-if="step !== null" :id="formId" class="edit-step" novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedBy, invalid }"
                :label="t('plan.edit.name')"
                :error="fields.of('title')"
                :hint="templateTitle === null ? null : t('plan.edit.titleHelp', { template: templateTitle })"
            >
                <TextInput
                    :id="id"
                    v-model="title"
                    :placeholder="templateTitle ?? undefined"
                    :invalid="invalid"
                    :described-by="describedBy"
                    :maxlength="STEP_TITLE_MAX"
                />
            </FormField>
            <p v-if="hint !== null" class="edit-step__hint">{{ hint }}</p>
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('plan.edit.notes')" :error="fields.of('notes')">
                <NotesInput :id="id" v-model="notes" :invalid="invalid" :described-by="describedBy" :maxlength="STEP_NOTES_MAX" />
            </FormField>
            <FormField :label="t('plan.edit.date')" group>
                <p class="edit-step__due tnum">{{ due }}</p>
                <div class="edit-step__buttons">
                    <BaseButton v-if="releaseOn !== null" size="compact" @click="move">{{ t('plan.menu.move') }}</BaseButton>
                    <BaseButton v-if="step.deadline !== null || step.pinnedOn !== null" size="compact" @click="togglePin">{{
                        step.pinnedOn === null ? t('plan.menu.pin') : t('plan.menu.unpin')
                    }}</BaseButton>
                </div>
            </FormField>
            <FormField :label="t('plan.edit.files')" group>
                <div v-if="step.files.length > 0" class="edit-step__files">
                    <FileChip
                        v-for="file in step.files"
                        :key="file.id"
                        :file="file"
                        :label="file.label ?? file.name"
                        @press="fileActions.primary(file, fileContext)?.run()"
                    />
                </div>
                <BaseButton class="edit-step__link" size="compact" @click="page.linkToStep(step)">{{ t('plan.menu.link') }}</BaseButton>
            </FormField>
        </form>
        <template v-if="step !== null" #aside>
            <BaseButton v-if="step.deletable" variant="danger" @click="remove">{{ t('plan.menu.delete') }}</BaseButton>
            <BaseButton v-else variant="ghost" @click="skipOrReopen">{{ closed ? t('plan.menu.reopen') : t('plan.menu.skip') }}</BaseButton>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('plan.edit.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.edit-step {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
}

.edit-step__hint {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.edit-step__due {
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.edit-step__buttons,
.edit-step__files {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}

.edit-step__link {
    align-self: flex-start;
}
</style>
