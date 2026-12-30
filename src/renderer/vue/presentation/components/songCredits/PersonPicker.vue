<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContributorView } from '../../../../../contract/views';
import BaseCombobox from '../ui/BaseCombobox.vue';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { CREDITED_NAME_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ contributors: readonly ContributorView[]; label: string; invalid?: boolean }>();

const model = defineModel<string | null>({ required: true });

const { t } = useI18n();
const dialogs = useSheetDialogs();

const options = computed(() =>
    props.contributors.map((person) => ({
        value: person.id,
        label: person.creditedName,
        ...(person.isSelf ? { hint: t('sheet.settings.you') } : {}),
    })),
);

const custom = (text: string): string => t('songCredits.newPerson', { name: text });

const value = computed({
    get: () => model.value,
    set: (next: string | null) => {
        if (next === null || props.contributors.some((person) => person.id === next)) {
            model.value = next;
            return;
        }
        const before = model.value;
        model.value = null;
        void dialogs.contributor(null, { name: next }).then((id) => {
            model.value = id ?? before;
        });
    },
});
</script>

<template>
    <BaseCombobox
        v-model="value"
        :options="options"
        :label="label"
        :invalid="invalid"
        :placeholder="t('songCredits.choosePerson')"
        :maxlength="CREDITED_NAME_MAX"
        :custom="custom"
        :empty="t('songCredits.noPerson')"
    />
</template>
