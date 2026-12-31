<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatsConnectionView } from '../../../../../contract/views';
import { useStatsConnection } from '../../../application/useStatsConnection';
import { signInScope } from '../../../domain/stats/platforms';

const props = defineProps<{ connection: StatsConnectionView }>();

const { t } = useI18n();
const { when } = useStatsConnection();
const scope = computed(() => (props.connection.platform === 'instagram' ? null : signInScope(props.connection.platform)));
const LAST = { instagram: 'last', youtube_shorts: 'lastShorts', tiktok: 'lastVideos' } as const;

const status = computed(() => {
    const { lastUpdateAt, reels } = props.connection;
    return lastUpdateAt === null
        ? t('stats.connection.noUpdate')
        : t(`stats.connection.${LAST[props.connection.platform]}`, { when: when(lastUpdateAt), n: reels ?? 0 }, reels ?? 0);
});
const problem = computed(() => {
    if (props.connection.state === 'needs_token') {
        return t(scope.value === null ? 'stats.connection.needsToken' : `stats.connection.${scope.value}.needsToken`);
    }
    const { error } = props.connection;
    if (error === null) {
        return '';
    }
    return t(scope.value === null ? `errors.stats.platform_${error}` : `stats.connection.${scope.value}.problem.${error}`);
});
</script>

<template>
    <div class="stats-connection" data-test="stats-connection">
        <p class="stats-connection__platform">{{ t(`stats.source.${connection.platform}`) }}</p>
        <p class="stats-connection__status tnum">{{ status }}</p>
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

.stats-connection__platform {
    font-weight: 500;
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
