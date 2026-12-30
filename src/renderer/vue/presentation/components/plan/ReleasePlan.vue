<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import BaseButton from '../ui/BaseButton.vue';
import CatchUpBanner from '../release/CatchUpBanner.vue';
import CollapsedWeeks from './CollapsedWeeks.vue';
import PlanGutter from './PlanGutter.vue';
import PlanStepRow from './PlanStepRow.vue';
import PlanWeek from './PlanWeek.vue';
import TemplateUpdateBanner from './TemplateUpdateBanner.vue';
import TodayRule from './TodayRule.vue';
import {
    collapsedWeeks,
    keepCollapsed,
    nextOpenStep,
    planByPhase,
    planLayout,
    weekSectionOf,
    type PlanSection,
} from '../../../domain/plan/weeks';
import { useDayFormat } from '../../../application/useDayFormat';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useReleasePage } from '../../../application/useReleasePage';

const props = withDefaults(defineProps<{ view?: 'weeks' | 'phases' }>(), { view: 'weeks' });

const { t } = useI18n();
const route = useRoute();
const page = useReleasePage();
const format = useDayFormat();
const releaseDialogs = useReleaseDialogs();

const container = ref<HTMLElement | null>(null);
const expanded = reactive(new Set<number>());
const activeId = ref<string | null>(null);

const release = computed(() => page.release.value);
const today = computed(() => page.today.value);
const steps = computed(() => release.value?.plan.steps ?? []);
const live = computed(() => planLayout(steps.value, release.value?.releaseOn ?? null, today.value));
const frozen = ref<Set<number> | null>(null);
watch(
    () => `${release.value?.id ?? ''}|${release.value?.releaseOn ?? ''}`,
    () => {
        frozen.value = null;
    },
);
watch(
    live,
    (value) => {
        if (frozen.value === null && release.value !== null) {
            frozen.value = collapsedWeeks(value);
        }
    },
    { immediate: true },
);
const layout = computed(() => (frozen.value === null ? live.value : keepCollapsed(live.value, frozen.value)));
const phases = computed(() => planByPhase(steps.value));
const backCatalogue = computed(() => release.value?.out === true && steps.value.length === 0);

const todayText = computed(() => {
    if (layout.value.today === null) {
        return null;
    }
    const day = format.value.day(today.value, today.value);
    const next = nextOpenStep(steps.value, today.value);
    const deadline = next?.deadline ?? null;
    if (next === null || deadline === null) {
        return t('plan.todayAllClosed', { day });
    }
    return t('plan.today', { day, step: page.stepTitle(next), due: format.value.day(deadline, today.value) });
});

const sectionKey = (section: PlanSection): string =>
    section.kind === 'week' ? `week-${String(section.week.index)}` : `run-${String(section.weeks[0]?.index ?? 0)}`;

const orderedIds = computed(() =>
    props.view === 'phases'
        ? phases.value.flatMap((group) => group.steps.map((step) => step.id))
        : layout.value.sections.flatMap((section) => {
              if (section.kind === 'collapsed' && !expanded.has(section.weeks[0]?.index ?? 0)) {
                  return [];
              }
              const weeks = section.kind === 'week' ? [section.week] : section.weeks;
              return weeks.flatMap((week) => [...week.steps, ...(week.releaseDay ?? [])].map((step) => step.id));
          }),
);
const focusId = computed(() =>
    activeId.value !== null && orderedIds.value.includes(activeId.value) ? activeId.value : (orderedIds.value[0] ?? null),
);

function setOpen(section: PlanSection, open: boolean): void {
    const first = section.kind === 'collapsed' ? (section.weeks[0]?.index ?? 0) : null;
    if (first === null) {
        return;
    }
    if (open) {
        expanded.add(first);
    } else {
        expanded.delete(first);
    }
}

function moveFocus(event: KeyboardEvent): void {
    const target = event.target;
    if (
        !(target instanceof HTMLElement) ||
        !target.hasAttribute('data-plan-row') ||
        (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    ) {
        return;
    }
    if (event.altKey || event.metaKey || event.ctrlKey) {
        return;
    }
    const rows = [...(container.value?.querySelectorAll<HTMLElement>('[data-plan-row]') ?? [])];
    const next = rows[rows.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function scrollToElement(element: HTMLElement): void {
    const main = document.getElementById('main');
    if (main === null) {
        return;
    }
    const margin = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 0;
    const top = element.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - margin;
    const visible = element.getBoundingClientRect().bottom <= main.getBoundingClientRect().bottom;
    if (visible && top >= main.scrollTop) {
        return;
    }
    if (reducedMotion()) {
        main.scrollTop = top;
        return;
    }
    const from = main.scrollTop;
    const started = performance.now();
    const step = (now: number): void => {
        const progress = Math.min(1, (now - started) / 160);
        const eased = 1 - (1 - progress) ** 3;
        main.scrollTop = from + (top - from) * eased;
        if (progress < 1) {
            requestAnimationFrame(step);
        }
    };
    requestAnimationFrame(step);
}

function markTarget(row: HTMLElement): void {
    row.dataset['target'] = '';
    row.addEventListener(
        'blur',
        () => {
            delete row.dataset['target'];
        },
        { once: true },
    );
    row.focus({ preventScroll: true, focusVisible: true });
}

async function openOnPosition(): Promise<void> {
    const hash = route.hash.startsWith('#step-') ? route.hash.slice('#step-'.length) : null;
    if (hash !== null && props.view === 'weeks') {
        const index = weekSectionOf(layout.value, hash);
        const section = index === null ? undefined : layout.value.sections[index];
        if (section !== undefined) {
            setOpen(section, true);
        }
    }
    await nextTick();
    const root = container.value;
    if (root === null) {
        return;
    }
    if (hash !== null) {
        const row = root.querySelector<HTMLElement>(`#step-${CSS.escape(hash)}`);
        if (row !== null) {
            activeId.value = hash;
            await nextTick();
            scrollToElement(row);
            markTarget(row);
            return;
        }
    }
    const late = steps.value.find((step) => step.overdue);
    const target =
        (late === undefined ? null : root.querySelector<HTMLElement>(`#step-${CSS.escape(late.id)}`)?.closest<HTMLElement>('.plan-week')) ??
        root.querySelector<HTMLElement>('.today-rule')?.closest<HTMLElement>('.plan-week') ??
        null;
    if (target !== null) {
        scrollToElement(target);
    }
}

onMounted(() => {
    void openOnPosition();
});

watch(
    () => route.hash,
    () => {
        void openOnPosition();
    },
);

watch(
    () => props.view,
    () => {
        void openOnPosition();
    },
);
</script>

<template>
    <div ref="container" class="release-plan" @keydown="moveFocus">
        <CatchUpBanner v-if="release !== null && release.plan.overdueCount >= 3" />
        <TemplateUpdateBanner v-if="release !== null && release.plan.templateUpdate !== null" />
        <template v-if="backCatalogue">
            <p class="release-plan__notice">{{ t('plan.backCatalogue') }}</p>
            <BaseButton class="release-plan__cta" @click="page.restoreTemplate()">{{ t('release.restoreTemplate') }}</BaseButton>
        </template>
        <template v-else-if="release !== null">
            <div v-if="!release.plan.scheduled" class="release-plan__notice-row">
                <p class="release-plan__notice">{{ t('plan.noDate') }}</p>
                <BaseButton @click="releaseDialogs.reschedule(release)">{{ t('release.setReleaseDate') }}</BaseButton>
            </div>
            <p v-if="layout.allClosed" class="release-plan__notice">{{ t('plan.allClosed', { n: steps.length }) }}</p>
            <p v-else class="release-plan__intro">{{ t(view === 'phases' ? 'plan.introPhases' : 'plan.intro') }}</p>
            <div v-if="view === 'phases'" class="release-plan__phases">
                <section v-for="group in phases" :key="group.phase" class="release-plan__phase" :aria-labelledby="`phase-${group.phase}`">
                    <h3 :id="`phase-${group.phase}`" class="release-plan__phase-title">{{ t(`plan.phases.${group.phase}`) }}</h3>
                    <div v-for="step in group.steps" :key="step.id" class="release-plan__phase-row">
                        <PlanGutter :offset-days="step.offsetDays" :today="today" />
                        <PlanStepRow :step="step" variant="phase" :focusable="focusId === step.id" @focused="activeId = step.id" />
                    </div>
                </section>
            </div>
            <div v-else class="release-plan__weeks">
                <TodayRule v-if="layout.today === 'top' && todayText !== null" class="release-plan__today" :text="todayText" />
                <template v-for="section in layout.sections" :key="sectionKey(section)">
                    <PlanWeek
                        v-if="section.kind === 'week'"
                        :week="section.week"
                        :release-on="release.releaseOn"
                        :today="today"
                        :today-text="todayText"
                        :focus-id="focusId"
                        @focused="activeId = $event"
                    />
                    <CollapsedWeeks
                        v-else
                        :open="expanded.has(section.weeks[0]?.index ?? 0)"
                        :weeks="section.weeks"
                        :release-on="release.releaseOn"
                        :today="today"
                        :today-text="todayText"
                        :focus-id="focusId"
                        @update:open="setOpen(section, $event)"
                        @focused="activeId = $event"
                    />
                </template>
                <TodayRule v-if="layout.today === 'end' && todayText !== null" class="release-plan__today" :text="todayText" />
            </div>
        </template>
    </div>
</template>

<style scoped>
.release-plan {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 60rem;
}

.release-plan__intro,
.release-plan__notice {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.release-plan__notice {
    color: var(--color-ink);
}

.release-plan__notice-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
}

.release-plan__cta {
    align-self: flex-start;
}

.release-plan__weeks,
.release-plan__phases {
    display: flex;
    flex-direction: column;
}

.release-plan__today {
    margin-left: var(--gutter-week);
}

.release-plan__phases {
    gap: var(--space-5);
}

.release-plan__phase-title {
    margin-bottom: var(--space-1);
    padding-left: var(--gutter-week);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.release-plan__phase-row {
    display: grid;
    grid-template-columns: var(--gutter-week) minmax(0, 1fr);
}

.release-plan__phase-row + .release-plan__phase-row {
    border-top: var(--rule) solid var(--color-rule);
}

.release-plan__phase-row :deep(.plan-gutter) {
    padding-top: 0.5rem;
}

@container main (max-width: 52rem) {
    .release-plan__today {
        margin-left: var(--gutter-week-narrow);
    }

    .release-plan__phase-title {
        padding-left: var(--gutter-week-narrow);
    }

    .release-plan__phase-row {
        grid-template-columns: var(--gutter-week-narrow) minmax(0, 1fr);
    }
}
</style>
