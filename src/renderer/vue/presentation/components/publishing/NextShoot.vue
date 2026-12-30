<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, NextShootView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';

const props = defineProps<{ shoot: NextShootView; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const dialogs = usePublishingDialogs();

const n = computed(() => props.shoot.keys.length);
const name = computed(() => props.shoot.series?.name ?? t('publishing.shoot.noSeries'));
const lines = computed(() =>
    props.shoot.videos.map((video) => t('publishing.shoot.count', { n: video.count, video: video.song?.title ?? video.title ?? '' })),
);
</script>

<template>
    <div class="next-shoot" role="group" :aria-label="name" data-next-shoot>
        <h3 class="next-shoot__series">{{ name }}</h3>
        <p class="next-shoot__lede">
            {{ t('publishing.shoot.lede', { n }, n) }} {{ t('publishing.shoot.first', { day: format.day(shoot.day, today) }) }}
        </p>
        <ul class="next-shoot__videos">
            <li v-for="(line, index) in lines" :key="index">{{ line }}</li>
        </ul>
        <div>
            <BaseButton size="compact" @click="dialogs.markShot(shoot)">{{ t('publishing.shoot.mark') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.next-shoot {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.next-shoot__series {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
    overflow-wrap: anywhere;
}

.next-shoot__lede {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.next-shoot__videos {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}
</style>
