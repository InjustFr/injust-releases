<script setup lang="ts">
import { computed } from 'vue';
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import ReleaseSleeve from '../releases/ReleaseSleeve.vue';
import { countdownMessage, countdownOf } from '../../../domain/releases/countdown';
import { useDayFormat } from '../../../application/useDayFormat';
import { useToday } from '../../../application/useToday';

const props = defineProps<{ release: ReleaseSummaryView; ink: number; rail: boolean }>();

const { t } = useI18n();
const format = useDayFormat();
const today = useToday();

const when = computed(() => {
    const message = countdownMessage(countdownOf(props.release), format.value.monthYear);
    const countdown = message.count === undefined ? t(message.key, message.params) : t(message.key, message.params, message.count);
    return props.release.releaseOn === null
        ? countdown
        : t('nav.releaseWhen', { day: format.value.day(props.release.releaseOn, today.value), countdown });
});
const late = computed(() => props.release.planCounts.overdue);
const tooltip = computed(() =>
    [props.release.title, when.value, late.value > 0 ? t('nav.lateCount', { n: late.value }) : null].filter(Boolean).join('. '),
);
</script>

<template>
    <TooltipRoot :disabled="!rail">
        <TooltipTrigger as-child>
            <RouterLink
                :to="`/releases/${release.id}`"
                :class="['coming-out', { 'coming-out--rail': rail }]"
                :aria-label="rail ? tooltip : undefined"
            >
                <ReleaseSleeve size="thumb" :cover-link-id="release.coverLinkId" :title="release.title" />
                <span v-if="!rail" class="coming-out__text">
                    <InkedTitle class="coming-out__title" :ink="ink">{{ release.title }}</InkedTitle>
                    <span class="coming-out__meta tnum">{{ when }}</span>
                    <span v-if="late > 0" class="coming-out__meta coming-out__meta--late tnum">{{ t('nav.lateCount', { n: late }) }}</span>
                </span>
            </RouterLink>
        </TooltipTrigger>
        <TooltipPortal>
            <TooltipContent class="sidebar__tooltip" side="right" :side-offset="6">{{ tooltip }}</TooltipContent>
        </TooltipPortal>
    </TooltipRoot>
</template>

<style scoped>
.coming-out {
    display: grid;
    grid-template-columns: var(--thumb) minmax(0, 1fr);
    align-items: start;
    gap: var(--space-2);
    padding: 0.375rem var(--space-2);
    border-radius: var(--radius-control);
    text-decoration: none;
}

.coming-out:hover {
    background: var(--color-hover);
}

.coming-out:focus-visible {
    outline-offset: calc(-1 * var(--focus-width));
}

.coming-out--rail {
    display: inline-flex;
    padding: var(--space-1);
}

.coming-out__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.coming-out__title {
    overflow-wrap: anywhere;
    font-size: 0.9375rem;
    line-height: 1.2;
}

.coming-out__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.coming-out__meta--late {
    color: var(--color-late);
}
</style>
