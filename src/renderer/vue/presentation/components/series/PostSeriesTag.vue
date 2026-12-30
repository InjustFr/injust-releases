<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { PostKind, PostSeriesView } from '../../../../../contract/views';
import { kindNameKey } from '../../../domain/publishing/kinds';

defineProps<{ series: PostSeriesView; kind: PostKind | null }>();

const { t } = useI18n();
</script>

<template>
    <span class="post-series-tag" data-series-tag
        >{{ series.number === null ? series.name : t('series.tag', { name: series.name, n: series.number })
        }}<template v-if="series.severalVideos && kind !== null"> · {{ t(kindNameKey(kind)) }}</template></span
    >
</template>

<style scoped>
.post-series-tag {
    color: var(--color-muted);
    white-space: nowrap;
}
</style>
