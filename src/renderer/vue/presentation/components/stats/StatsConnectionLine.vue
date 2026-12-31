<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatsConnectionView } from '../../../../../contract/views';
import { useStatsConnection } from '../../../application/useStatsConnection';
import BaseButton from '../ui/BaseButton.vue';

const props = defineProps<{ connection: StatsConnectionView }>();

const { t } = useI18n();
const { when, update } = useStatsConnection();

const status = computed(() => {
    const { lastUpdateAt, reels } = props.connection;
    return lastUpdateAt === null
        ? t('stats.connection.noUpdate')
        : t('stats.connection.last', { when: when(lastUpdateAt), n: reels ?? 0 }, reels ?? 0);
});
const problem = computed(() => {
    if (props.connection.state === 'needs_token') {
        return t('stats.connection.needsToken');
    }
    return props.connection.error === null ? '' : t(`errors.stats.platform_${props.connection.error}`);
});
</script>

<template>
    <div class="stats-connection" data-test="stats-connection">
        <p class="stats-connection__status tnum">{{ status }}</p>
        <BaseButton size="compact" :disabled="connection.state === 'needs_token'" :loading="connection.running" @click="update">{{
            t('stats.connection.updateNow')
        }}</BaseButton>
        <p class="stats-connection__problem" role="status">{{ problem }}</p>
    </div>
</template>

<style scoped>
.stats-connection {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
}

.stats-connection__problem {
    flex-basis: 100%;
    max-width: var(--measure);
    color: var(--color-ink);
}

.stats-connection__problem:empty {
    position: absolute;
}
</style>
