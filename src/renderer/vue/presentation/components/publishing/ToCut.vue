<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PostView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { useSelection } from '../../composables/useSelection';

const props = defineProps<{ videos: PostView[]; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const actions = usePostActions();

const busy = ref(false);
const ticked = useSelection(() => props.videos.map((video) => video.key));
const n = computed(() => props.videos.length);
const chosen = computed(() => ticked.keys.value.length);

const label = (video: PostView): string => `${format.value.day(video.day, props.today)}, ${video.song?.title ?? actions.kindName(video)}`;

async function cut(): Promise<void> {
    const keys = ticked.keys.value;
    if (keys.length === 0 || busy.value) {
        return;
    }
    busy.value = true;
    try {
        if (await actions.cut(keys)) {
            ticked.clear();
        }
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <div class="to-cut" data-to-cut>
        <p class="to-cut__lede">{{ t('publishing.toCut.lede', { n }, n) }}</p>
        <ul class="to-cut__videos" role="list">
            <li v-for="video in videos" :key="video.key" class="to-cut__video" @click.capture="ticked.capture">
                <BaseCheckbox
                    :model-value="ticked.has(video.key)"
                    :label="label(video)"
                    @update:model-value="ticked.set(video.key, $event)"
                />
                <span v-if="video.missed" class="to-cut__note">{{ t('publishing.shoot.missed') }}</span>
            </li>
        </ul>
        <div class="to-cut__actions">
            <BaseButton size="compact" :disabled="chosen === 0" :loading="busy" @click="cut">{{
                t('publishing.toCut.mark', { n: chosen }, chosen)
            }}</BaseButton>
            <BaseButton variant="ghost" size="compact" @click="chosen === n ? ticked.clear() : ticked.all()">{{
                chosen === n ? t('common.selectNone') : t('common.selectAll')
            }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.to-cut {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.to-cut__lede {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.to-cut__videos {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
}

.to-cut__video {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.to-cut__note {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.to-cut__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
