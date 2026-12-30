<script setup lang="ts">
import { computed } from 'vue';
import { I18nT, useI18n } from 'vue-i18n';
import type { DayString, PostView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import { pickTargetOf } from '../../../domain/footage/pick';
import { canPick, clipLine } from '../../../domain/footage/postLine';
import { useClipActions } from '../../../application/useClipActions';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFootageDialogs } from '../../../application/useFootageDialogs';

const props = defineProps<{ post: Pick<PostView, 'key' | 'day' | 'kind' | 'song' | 'clips' | 'clipNote' | 'stockLeft'> }>();

const { t } = useI18n();
const format = useDayFormat();
const actions = useClipActions();
const dialogs = useFootageDialogs();

const line = computed(() => clipLine(props.post));
const names = computed(() => (line.value?.type === 'clips' ? line.value.clips : []));
const parts = computed(() => format.value.listParts(names.value.map((clip) => clip.name)));

const text = computed(() => {
    const value = line.value;
    switch (value?.type) {
        case 'pick':
            return t('footage.post.pick', { n: value.n, song: value.song }, value.n);
        case 'none_left':
            return t('footage.post.noneLeft', { song: value.song });
        case 'which':
            return t('footage.post.which');
        default:
            return '';
    }
});

function pick(day: DayString = props.post.day): void {
    dialogs.pick(pickTargetOf(props.post), day);
}
</script>

<template>
    <p v-if="line !== null" class="post-clips" data-clip-line>
        <I18nT v-if="line.type === 'clips'" keypath="footage.post.clip" :plural="names.length" tag="span">
            <template #names
                ><template v-for="(part, index) in parts" :key="index"
                    ><button
                        v-if="part.index !== null"
                        type="button"
                        :class="['post-clips__name', { 'post-clips__name--missing': names[part.index]?.missing === true }]"
                        :aria-label="t('footage.post.open', { name: part.value })"
                        @click="actions.open(names[part.index]?.linkId ?? '')"
                    >
                        {{ part.value }}</button
                    ><template v-else>{{ part.value }}</template></template
                ></template
            >
        </I18nT>
        <span v-else>{{ text }}</span>
        <BaseButton v-if="canPick(line)" size="compact" variant="ghost" @click="pick()">{{ t('footage.post.pickAction') }}</BaseButton>
    </p>
</template>

<style scoped>
.post-clips {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.post-clips__name {
    padding: 0;
    border: none;
    background: none;
    color: var(--color-ink);
    font: inherit;
    text-decoration: underline;
    text-decoration-color: var(--color-subtle);
    text-underline-offset: 0.1875rem;
    cursor: pointer;
}

.post-clips__name--missing {
    color: var(--color-missing);
}
</style>
