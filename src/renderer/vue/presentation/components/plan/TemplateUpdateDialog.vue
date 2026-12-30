<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Check } from '@lucide/vue';
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { TemplateUpdateStepView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import { offsetLabel } from '../../../domain/plan/offsets';
import { initialTicks, skippedKeys, templateUpdateCounts, type TemplateTicks } from '../../../domain/plan/templateUpdate';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const page = useReleasePage();

const ticks = ref<TemplateTicks>({});
const hints = reactive(new Set<string>());
const saving = ref(false);

const release = computed(() => page.release.value);
const steps = computed<TemplateUpdateStepView[]>(() => release.value?.plan.templateUpdate?.steps ?? []);
const counts = computed(() => templateUpdateCounts(steps.value, ticks.value));
const open = computed({
    get: () => page.dialogs.updatingTemplate && steps.value.length > 0,
    set: (value: boolean) => {
        page.dialogs.updatingTemplate = value;
    },
});

watch(
    () => page.dialogs.updatingTemplate,
    (value) => {
        if (value) {
            ticks.value = initialTicks(steps.value);
            hints.clear();
        }
    },
);

const title = (step: TemplateUpdateStepView): string => page.stepTitle({ title: null, templateKey: step.templateKey });
const offset = (step: TemplateUpdateStepView): string => {
    const label = offsetLabel(step.offsetDays);
    return t(label.key, { n: label.n });
};
const rowId = (step: TemplateUpdateStepView): string => `template-update-${step.templateKey}`;

function setTick(step: TemplateUpdateStepView, value: boolean | 'indeterminate'): void {
    ticks.value = { ...ticks.value, [step.templateKey]: value === true };
}

function toggleHint(step: TemplateUpdateStepView): void {
    if (hints.has(step.templateKey)) {
        hints.delete(step.templateKey);
    } else {
        hints.add(step.templateKey);
    }
}

async function confirm(): Promise<void> {
    const current = release.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    const added = steps.value.length;
    const { todo } = counts.value;
    try {
        await api.change('restore-template-steps', { releaseId: current.id, skip: skippedKeys(steps.value, ticks.value) });
        page.dialogs.updatingTemplate = false;
        toast.success(t('plan.templateUpdate.toast', { n: added, todo }));
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('plan.templateUpdate.title')" width="sheet" focus=".template-dialog__box">
        <p class="template-dialog__lede">{{ t('plan.templateUpdate.lede', { release: release?.title ?? '' }) }}</p>
        <ul class="template-dialog__rows">
            <li v-for="step in steps" :key="step.templateKey" class="template-dialog__row" :data-test="`template-step-${step.templateKey}`">
                <CheckboxRoot
                    class="template-dialog__box"
                    :model-value="ticks[step.templateKey] ?? !step.past"
                    :aria-labelledby="rowId(step)"
                    @update:model-value="setTick(step, $event)"
                >
                    <CheckboxIndicator class="template-dialog__indicator"
                        ><Check class="template-dialog__glyph" :stroke-width="3" aria-hidden="true"
                    /></CheckboxIndicator>
                </CheckboxRoot>
                <button
                    :id="rowId(step)"
                    type="button"
                    class="template-dialog__title"
                    :aria-expanded="hints.has(step.templateKey)"
                    @click="toggleHint(step)"
                >
                    {{ title(step) }}
                </button>
                <span class="template-dialog__offset">{{ offset(step) }}</span>
                <span class="template-dialog__day">{{ step.deadline === null ? '' : format.day(step.deadline, page.today.value) }}</span>
                <span class="template-dialog__past">{{ step.past ? t('plan.templateUpdate.past') : '' }}</span>
                <p v-if="hints.has(step.templateKey)" class="template-dialog__hint">{{ t(`steps.${step.templateKey}.hint`) }}</p>
            </li>
        </ul>
        <template #aside>
            <p class="template-dialog__count" aria-live="polite">
                {{ t('plan.templateUpdate.count', { todo: counts.todo, skipped: counts.skipped }) }}
            </p>
        </template>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" :loading="saving" @click="confirm">{{ t('plan.templateUpdate.confirm') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.template-dialog__lede {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.template-dialog__rows {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
}

.template-dialog__row {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr) 3.5rem 6.5rem 6rem;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
}

.template-dialog__row + .template-dialog__row {
    border-top: var(--rule) solid var(--color-rule);
}

.template-dialog__box {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    padding: 0;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-box);
    background: transparent;
    color: var(--color-on-ink);
}

.template-dialog__box[data-state='checked'] {
    border-color: var(--color-ink);
    background: var(--color-ink);
}

.template-dialog__indicator {
    display: inline-flex;
}

.template-dialog__glyph {
    width: 0.75rem;
    height: 0.75rem;
}

.template-dialog__title {
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
    overflow-wrap: anywhere;
    cursor: pointer;
}

.template-dialog__title:hover {
    text-decoration: underline;
}

.template-dialog__offset,
.template-dialog__day,
.template-dialog__past {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.template-dialog__hint {
    grid-column: 2 / -1;
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}

.template-dialog__count {
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

@media (max-width: 48rem) {
    .template-dialog__row {
        grid-template-columns: 1rem minmax(0, 1fr) auto;
    }

    .template-dialog__day,
    .template-dialog__past {
        grid-column: 2 / -1;
    }
}
</style>
