<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseSummaryView } from '../../../../../contract/views';
import InkedTitle from '../ui/InkedTitle.vue';
import ReleaseSleeve, { type SleeveSize } from './ReleaseSleeve.vue';
import { countdownMessage, countdownOf } from '../../../domain/releases/countdown';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{ release: ReleaseSummaryView; ink: number; today: DayString; focusable: boolean }>();
const emit = defineEmits<{ menu: [event: MouseEvent]; keydown: [event: KeyboardEvent] }>();

const { t } = useI18n();
const format = useDayFormat();

const size = computed<SleeveSize>(() => (props.release.type === 'single' ? 'single' : props.release.type));
const typeLine = computed(() => {
    const type = t(`releases.types.${props.release.type}`);
    return props.release.releaseOn === null
        ? type
        : t('releases.typeDate', { type, dayYear: format.value.dayYear(props.release.releaseOn) });
});
const countdown = computed(() => {
    const message = countdownMessage(countdownOf(props.release), format.value.monthYear);
    return message.count === undefined ? t(message.key, message.params) : t(message.key, message.params, message.count);
});
</script>

<template>
    <li :class="['shelf-item', `shelf-item--${size}`]">
        <RouterLink
            class="shelf-item__link"
            :to="`/releases/${release.id}`"
            :tabindex="focusable ? 0 : -1"
            @contextmenu="emit('menu', $event)"
            @keydown="emit('keydown', $event)"
        >
            <span class="shelf-item__stand"
                ><ReleaseSleeve :size="size" :cover-link-id="release.coverLinkId" :title="release.title"
            /></span>
            <span class="shelf-item__caption">
                <InkedTitle class="shelf-item__title" :ink="ink">{{ release.title }}</InkedTitle>
                <span class="shelf-item__meta tnum">{{ typeLine }}</span>
                <span v-if="release.releaseOn !== null || !release.out" class="shelf-item__meta tnum">{{ countdown }}</span>
                <span v-if="release.planCounts.overdue > 0" class="shelf-item__meta shelf-item__meta--late tnum">
                    {{ t('nav.lateCount', { n: release.planCounts.overdue }) }}
                </span>
            </span>
        </RouterLink>
        <RouterLink v-if="release.parent !== null" class="shelf-item__relation" :to="`/releases/${release.parent.id}`" tabindex="-1">
            {{ t('releases.fromParent', { title: release.parent.title }) }}
        </RouterLink>
        <span v-else-if="release.singleCount > 0" class="shelf-item__relation shelf-item__relation--plain">
            {{ t('releases.singleCount', { n: release.singleCount }, release.singleCount) }}
        </span>
    </li>
</template>

<style scoped>
.shelf-item {
    display: flex;
    flex-direction: column;
    width: var(--sleeve-width);
}

.shelf-item--album {
    --sleeve-width: var(--shelf-album);
}

.shelf-item--ep {
    --sleeve-width: var(--shelf-ep);
}

.shelf-item--single {
    --sleeve-width: var(--shelf-single);
}

.shelf-item__stand {
    display: flex;
    align-items: flex-end;
    height: var(--shelf-height, var(--sleeve-width));
}

.shelf-item__link {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    color: inherit;
    text-decoration: none;
}

.shelf-item__link:hover .shelf-item__title {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.shelf-item__caption {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.shelf-item__title {
    overflow-wrap: anywhere;
    font-size: var(--text-ui);
    line-height: 1.25;
}

.shelf-item__meta,
.shelf-item__relation {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    overflow-wrap: anywhere;
}

.shelf-item__meta--late {
    color: var(--color-late);
}

.shelf-item__relation {
    text-decoration: none;
}

a.shelf-item__relation:hover {
    color: var(--color-ink);
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}
</style>
