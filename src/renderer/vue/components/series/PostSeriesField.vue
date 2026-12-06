<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostSeriesView, SeriesView } from '../../../../contract/views';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { seriesOptions } from '../../series/list';
import { useApi } from '../../composables/useApi';

const props = defineProps<{ own: PostSeriesView | null; fixed: boolean }>();

const seriesId = defineModel<string | null>({ required: true });

const { t } = useI18n();
const api = useApi();

const series = ref<SeriesView[]>([]);

void api
    .get('show-series', {})
    .then((view) => {
        series.value = view.series;
    })
    .catch(() => undefined);

const options = computed<SelectOption<string | null>[]>(() => [
    { value: null, label: t('series.field.none') },
    ...seriesOptions(series.value, props.own).map((entry) => ({ value: entry.id, label: entry.name })),
]);
</script>

<template>
    <p v-if="fixed && own !== null" class="post-series-field__fixed">{{ t('series.field.fixed', { name: own.name }) }}</p>
    <FormField v-else v-slot="{ id, describedBy }" :label="t('series.field.label')">
        <BaseSelect :id="id" v-model="seriesId" :options="options" :label="t('series.field.label')" :aria-describedby="describedBy" />
    </FormField>
</template>

<style scoped>
.post-series-field__fixed {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
