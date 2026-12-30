<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import PlanStepRow from '../plan/PlanStepRow.vue';
import { nextOnPlan } from '../../../domain/plan/weeks';
import { useReleasePage } from '../../../application/useReleasePage';

const emit = defineEmits<{ open: [] }>();

const { t } = useI18n();
const page = useReleasePage();

const steps = computed(() => nextOnPlan(page.release.value?.plan.steps ?? []));
</script>

<template>
    <section v-if="steps.length > 0" class="next-on-plan" aria-labelledby="next-on-plan">
        <h2 id="next-on-plan" class="next-on-plan__title">{{ t('release.nextOnPlan') }}</h2>
        <div class="next-on-plan__rows">
            <PlanStepRow v-for="step in steps" :key="step.id" :step="step" variant="compact" />
        </div>
        <BaseButton class="next-on-plan__open" @click="emit('open')">{{ t('release.openPlan') }}</BaseButton>
    </section>
</template>

<style scoped>
.next-on-plan {
    display: flex;
    flex-direction: column;
}

.next-on-plan__title {
    margin-bottom: var(--space-2);
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.next-on-plan__rows > :deep(.step-row) {
    border-top: var(--rule) solid var(--color-rule);
}

.next-on-plan__open {
    align-self: flex-start;
    margin-top: var(--space-3);
}
</style>
