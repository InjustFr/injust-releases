<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseDatePicker from '../ui/BaseDatePicker.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import ReleaseDateHint from '../releases/ReleaseDateHint.vue';
import { daysBetween } from '../../../domain/dates/days';
import { TEMPLATE_STEP_COUNT } from '../../../domain/plan/templates';
import { promoteHint } from '../../../domain/releases/promote';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useReleasePage } from '../../../application/useReleasePage';

const { t } = useI18n();
const page = useReleasePage();
const formId = useId();

const releaseOn = ref<DayString | null>(null);
const saving = ref(false);
const fields = useFieldErrors<'releaseOn'>((error) =>
    ['release.single_not_before_parent', 'shared.invalid_day'].includes(error.type) ? 'releaseOn' : null,
);

const track = computed(() => page.dialogs.promoting);
const release = computed(() => page.release.value);
const open = computed({
    get: () => track.value !== null,
    set: (value: boolean) => {
        if (!value) {
            page.dialogs.promoting = null;
        }
    },
});

watch(track, (current) => {
    fields.clear();
    if (current !== null) {
        releaseOn.value = release.value?.nextSingleDate ?? null;
    }
});

const hint = computed(() => {
    const current = release.value;
    if (current === null) {
        return null;
    }
    const value = promoteHint(current);
    switch (value.key) {
        case 'release.promote.hintLead':
            return t(value.key, { parent: value.parent, weeks: value.weeks, parentType: t(`releases.noun.${value.parentType}`) });
        default:
            return t(value.key, { parent: value.parent });
    }
});

const past = computed(() => releaseOn.value !== null && daysBetween(page.today.value, releaseOn.value) < 0);

async function submit(): Promise<void> {
    const chosen = track.value;
    if (chosen === null || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    if (await page.promote(chosen, releaseOn.value, fields.capture)) {
        page.dialogs.promoting = null;
    }
    saving.value = false;
}
</script>

<template>
    <BaseModal v-model:open="open" :title="track === null ? '' : t('release.promote.title', { song: track.song.title })">
        <form :id="formId" class="promote" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.date.field')" :error="fields.of('releaseOn')">
                <BaseDatePicker :id="id" v-model="releaseOn" clearable :invalid="invalid" :described-by="describedBy" />
                <p v-if="hint !== null" class="promote__hint">{{ hint }}</p>
                <ReleaseDateHint :day="releaseOn" past-key="release.promote.past" @use="releaseOn = $event" />
            </FormField>
            <p v-if="!past" class="promote__note">{{ t('release.promote.planNote', { n: TEMPLATE_STEP_COUNT.single }) }}</p>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('release.promote.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.promote {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.promote__hint,
.promote__note {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.promote__note {
    color: var(--color-ink);
}
</style>
