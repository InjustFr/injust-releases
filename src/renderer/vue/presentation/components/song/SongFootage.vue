<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { useClipImport } from '../../../application/useClipImport';

defineProps<{ song: Pick<SongDetailView, 'id' | 'title' | 'footage'> }>();

const { t } = useI18n();
const router = useRouter();
const clipImport = useClipImport();
</script>

<template>
    <dl class="song-footage">
        <div class="song-footage__fact">
            <dt class="song-footage__label">{{ t('footage.song.fact') }}</dt>
            <dd class="song-footage__value">
                <span :class="['tnum', { 'song-footage__empty': song.footage === null }]">{{
                    song.footage === null
                        ? t('footage.song.none')
                        : t('footage.song.line', { n: song.footage.count, ready: song.footage.ready }, song.footage.count)
                }}</span>
                <BaseButton
                    v-if="song.footage !== null"
                    size="compact"
                    variant="ghost"
                    @click="router.push({ path: '/publishing', query: { tab: 'footage' } })"
                    >{{ t('footage.song.open') }}</BaseButton
                >
                <BaseButton size="compact" variant="ghost" @click="clipImport.onSong(song)">{{ t('footage.importAction') }}</BaseButton>
            </dd>
        </div>
    </dl>
</template>

<style scoped>
.song-footage {
    max-width: 52rem;
}

.song-footage__fact {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: var(--space-3);
    align-items: baseline;
}

.song-footage__label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.song-footage__value {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    font: 400 var(--text-meta) / 1.5 var(--font-sleeve);
}

.song-footage__empty {
    color: var(--color-muted);
}
</style>
