<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { PostSeriesView } from '../../../../contract/views';

defineProps<{ series: PostSeriesView }>();

const { t } = useI18n();
</script>

<template>
    <span class="post-series-tag" data-series-tag>{{
        series.number === null ? series.name : t('series.tag', { name: series.name, n: series.number })
    }}</span>
</template>

<style scoped>
.post-series-tag {
    color: var(--color-muted);
    white-space: nowrap;
}
</style>
