<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, ReleaseRefView } from '../../../../../contract/views';
import ReleaseFlat from '../release/ReleaseFlat.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import { celebrationCopy } from '../../../domain/releases/celebration';
import { useCelebration } from '../../../application/useCelebration';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{ celebration: ReleaseRefView | null; today: DayString }>();

const { t } = useI18n();
const format = useDayFormat();
const { release, acknowledged, acknowledge } = useCelebration(() => props.celebration);

const copy = computed(() => (release.value === null ? null : celebrationCopy(release.value, props.today)));

const open = computed({
    get: () => props.celebration !== null && release.value !== null && acknowledged.value !== props.celebration.id,
    set: (value: boolean) => {
        if (!value) {
            void acknowledge();
        }
    },
});

const heading = computed(() => {
    const value = copy.value;
    const title = props.celebration?.title ?? '';
    if (value === null) {
        return title;
    }
    return value.later ? t('celebration.later', { title, longDate: format.value.longDate(value.day) }) : t('celebration.title', { title });
});

const summary = computed(() => {
    const value = copy.value;
    if (value === null) {
        return '';
    }
    const parts: string[] = [];
    if (value.summary !== null) {
        parts.push(
            value.summary.kind === 'timed'
                ? t('celebration.summary', { n: value.summary.n, minutes: value.summary.minutes }, value.summary.n)
                : t('celebration.summaryNoDuration', { n: value.summary.n }, value.summary.n),
        );
    }
    if (!value.later) {
        parts.push(t('celebration.today', { longDate: format.value.longDate(value.day) }));
    }
    return parts.join(' ');
});

const next = computed(() => {
    const value = copy.value?.next ?? null;
    if (value === null) {
        return t('celebration.nothingNext');
    }
    const step = value.step.title ?? t(`steps.${value.step.templateKey ?? ''}.title`);
    return t('celebration.next', { step, longDate: format.value.longDate(value.day) });
});
</script>

<template>
    <BaseModal v-model:open="open" width="flat" :closable="false" :title="heading" focus=".celebration__continue">
        <p class="celebration__summary">{{ summary }}</p>
        <div v-if="release !== null" class="celebration__flat">
            <ReleaseFlat :release="release" pressed />
        </div>
        <p class="celebration__next">{{ next }}</p>
        <template #footer>
            <BaseButton class="celebration__continue" variant="primary" @click="acknowledge()">{{ t('celebration.continue') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.celebration__summary,
.celebration__next {
    margin: 0;
    color: var(--color-ink);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.celebration__flat {
    --sleeve: 14rem;

    overflow-x: auto;
}
</style>
