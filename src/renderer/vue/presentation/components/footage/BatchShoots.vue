<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { BatchShootView, DayString } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useClipImport } from '../../../application/useClipImport';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{ shoots: readonly BatchShootView[]; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const clipImport = useClipImport();

const titleOf = (shoot: BatchShootView): string => {
    const day = format.value.day(shoot.day, props.today);
    return shoot.series === null ? t('footage.target.shoot', { day }) : t('footage.target.shootSeries', { day, series: shoot.series.name });
};

const songsOf = (shoot: BatchShootView): string =>
    format.value.list(shoot.songs.map((entry) => t('publishing.shoot.count', { n: entry.count, video: entry.song.title })));
</script>

<template>
    <ul class="batch-shoots" role="list">
        <li v-for="shoot in shoots" :key="shoot.id" class="batch-shoots__row" data-batch-shoot>
            <div class="batch-shoots__body">
                <span class="batch-shoots__title">{{ titleOf(shoot) }}</span>
                <p v-if="shoot.videos > 0" class="batch-shoots__line">
                    {{
                        t(
                            'footage.batch.videos',
                            { n: shoot.videos, posted: shoot.posted, cut: shoot.cut, toCut: shoot.toCut },
                            shoot.videos,
                        )
                    }}
                    {{ songsOf(shoot) }}
                </p>
                <p class="batch-shoots__line">
                    <span v-if="shoot.folder !== null" :class="{ 'batch-shoots__missing': shoot.folder.missing }">{{
                        t('footage.shootFolder', { folder: shoot.folder.name })
                    }}</span>
                    {{ t('footage.batch.clips', { n: shoot.clips, withSong: shoot.withSong }, shoot.clips) }}
                </p>
            </div>
            <BaseButton size="compact" @click="clipImport.onShoot(shoot, titleOf(shoot))">{{
                shoot.clips === 0 ? t('footage.importAction') : t('footage.importOthers')
            }}</BaseButton>
        </li>
    </ul>
</template>

<style scoped>
.batch-shoots {
    display: flex;
    flex-direction: column;
}

.batch-shoots__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.batch-shoots__row:first-child {
    border-top: none;
}

.batch-shoots__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.batch-shoots__title {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.batch-shoots__line {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    overflow-wrap: anywhere;
}

.batch-shoots__missing {
    color: var(--color-missing);
}
</style>
