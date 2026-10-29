<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, NextShootView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useDayFormat } from '../../composables/useDayFormat';
import { usePublishingDialogs } from '../../composables/usePublishingDialogs';

const props = defineProps<{ shoot: NextShootView; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const dialogs = usePublishingDialogs();

const n = computed(() => props.shoot.keys.length);
const lines = computed(() =>
    props.shoot.videos.map((video) => t('publishing.shoot.count', { n: video.count, video: video.song?.title ?? video.title ?? '' })),
);
</script>

<template>
    <div class="next-shoot" data-next-shoot>
        <p class="next-shoot__lede">
            {{ t('publishing.shoot.lede', { n }, n) }} {{ t('publishing.shoot.first', { day: format.day(shoot.day, today) }) }}
        </p>
        <ul class="next-shoot__videos">
            <li v-for="(line, index) in lines" :key="index">{{ line }}</li>
        </ul>
        <div>
            <BaseButton size="compact" @click="dialogs.markShot()">{{ t('publishing.shoot.mark') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.next-shoot {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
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
