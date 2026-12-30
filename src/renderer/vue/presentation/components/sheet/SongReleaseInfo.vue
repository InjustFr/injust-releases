<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useSheetDialogs } from '../../../application/useSheetDialogs';
import { useSheetWords } from '../../../application/useSheetWords';
import { infoSummary } from '../../../domain/sheet/releaseInfo';
import { creditSummary } from '../../../domain/songCredits/summary';

const props = defineProps<{ song: SongDetailView }>();

const { t } = useI18n();
const dialogs = useSheetDialogs();
const words = useSheetWords();

const info = computed(() => infoSummary(props.song, words.value).join(' '));
const credits = computed(() =>
    creditSummary(props.song.credits, {
        t: (key, params) => words.value.t(key, params),
        list: words.value.list,
        share: (bp) => words.value.number(bp / 100, bp % 100 === 0 ? 0 : 2),
    }).join(' '),
);
</script>

<template>
    <dl class="song-release-info">
        <div class="song-release-info__fact">
            <dt class="song-release-info__label">{{ t('sheet.info.fact') }}</dt>
            <dd class="song-release-info__value">
                <span>{{ info }}</span>
                <BaseButton size="compact" variant="ghost" @click="dialogs.releaseInfo(song.id)">{{ t('sheet.info.menu') }}</BaseButton>
            </dd>
        </div>
        <div class="song-release-info__fact">
            <dt class="song-release-info__label">{{ t('songCredits.fact') }}</dt>
            <dd class="song-release-info__value">
                <span>{{ credits }}</span>
                <BaseButton size="compact" variant="ghost" @click="dialogs.credits(song.id)">{{ t('songCredits.menu') }}</BaseButton>
            </dd>
        </div>
    </dl>
</template>

<style scoped>
.song-release-info {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 52rem;
}

.song-release-info__fact {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: var(--space-3);
    align-items: baseline;
}

.song-release-info__label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.song-release-info__value {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    font: 400 var(--text-meta) / 1.5 var(--font-sleeve);
}
</style>
