<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, ShootView, WorkStatus } from '../../../../../contract/views';
import RowMenu from '../ui/RowMenu.vue';
import StatusCheck from '../ui/StatusCheck.vue';
import ReleaseSleeve from '../releases/ReleaseSleeve.vue';
import { daysBetween, localToday, relativeDay } from '../../../domain/dates/days';
import { clipCount, shootNotes } from '../../../domain/plan/gateNote';
import type { MenuEntry } from '../../../domain/ui/menu';
import { useClipImport } from '../../../application/useClipImport';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ shoots: readonly ShootView[]; today: DayString; covers: ReadonlyMap<string, string | null> }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const clipImport = useClipImport();

const titleOf = (entry: { title: string | null; templateKey: string | null }): string =>
    entry.title ?? t(`steps.${entry.templateKey ?? ''}.title`);

const notesOf = (shoot: ShootView): string[] =>
    shootNotes(
        { shoot: { sharedWith: shoot.sharedWith, toFilm: shoot.toFilm }, notes: null },
        {
            list: format.value.list,
            dayYear: format.value.dayYear,
            day: (day) => format.value.day(day, props.today),
            stepTitle: titleOf,
            shootName: (key) => t(`plan.shoot.name.${key}`),
            localDay: (instant) => localToday(new Date(instant)),
            kindName: (kind) => t(`postKinds.${kind}.name`),
        },
    ).map((note) => (note.count === null ? t(note.key, note.params) : t(note.key, note.params, note.count)));

function relativeText(shoot: ShootView): string {
    const deadline = shoot.step.deadline;
    if (deadline === null) {
        return '';
    }
    if (shoot.step.late) {
        const days = Math.max(1, daysBetween(deadline, props.today));
        return t('common.daysLate', { n: days }, days);
    }
    const relative = relativeDay(deadline, props.today, false);
    switch (relative.kind) {
        case 'today':
            return t('common.today');
        case 'tomorrow':
            return t('common.tomorrow');
        case 'yesterday':
            return t('common.yesterday');
        case 'late':
            return t('common.daysLate', { n: relative.days }, relative.days);
        case 'in':
            return t('common.inDays', { n: relative.days }, relative.days);
    }
}

function clipsOf(shoot: ShootView): string | null {
    const count = clipCount(shoot);
    return count === null ? null : t(count.key, count.params, count.count ?? 0);
}

const menuOf = (shoot: ShootView): MenuEntry[] => [
    {
        id: 'import-clips',
        label: t('footage.menu.importClips'),
        run: () => void clipImport.onReleaseStep(shoot.release.id, shoot.step, shoot.release.title),
    },
];

const planLink = (shoot: ShootView) => ({ path: `/releases/${shoot.release.id}`, query: { tab: 'plan' }, hash: `#step-${shoot.step.id}` });

async function toggle(shoot: ShootView, status: WorkStatus): Promise<void> {
    const previous = shoot.step.status;
    try {
        await api.change('set-step-status', { stepId: shoot.step.id, status });
        if (status === 'done') {
            toast.success(t('next.ticked', { title: titleOf(shoot.step) }), {
                label: t('common.undo'),
                run: async () => {
                    try {
                        await api.change('set-step-status', { stepId: shoot.step.id, status: previous });
                    } catch (error) {
                        toast.failure(error, t('common.unexpected'));
                    }
                },
            });
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}
</script>

<template>
    <ul class="shoots" role="list">
        <li v-for="shoot in shoots" :key="shoot.step.id" class="shoots__row">
            <StatusCheck
                :status="shoot.step.status"
                :label="titleOf(shoot.step)"
                :late="shoot.step.late"
                :description="shoot.step.late ? relativeText(shoot) : null"
                @toggle="toggle(shoot, $event)"
            />
            <div class="shoots__body">
                <RouterLink class="shoots__title" :to="planLink(shoot)">{{ titleOf(shoot.step) }}</RouterLink>
                <span class="shoots__sub">
                    <ReleaseSleeve size="xs" :cover-link-id="covers.get(shoot.release.id) ?? null" :title="shoot.release.title" />
                    <RouterLink class="shoots__link" :to="`/releases/${shoot.release.id}`">{{ shoot.release.title }}</RouterLink>
                </span>
                <p v-for="(note, index) in notesOf(shoot)" :key="index" class="shoots__note">{{ note }}</p>
                <p v-if="clipsOf(shoot) !== null" class="shoots__clips">{{ clipsOf(shoot) }}</p>
            </div>
            <span v-if="shoot.step.deadline !== null" class="shoots__when tnum">
                <span>{{ format.day(shoot.step.deadline, today) }}</span>
                <span :class="['shoots__relative', { 'shoots__relative--late': shoot.step.late }]">{{ relativeText(shoot) }}</span>
            </span>
            <span v-else />
            <RowMenu :items="menuOf(shoot)" />
        </li>
    </ul>
</template>

<style scoped>
.shoots {
    display: flex;
    flex-direction: column;
}

.shoots__row {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto 2rem;
    align-items: start;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.shoots__row:first-child {
    border-top: none;
}

.shoots__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    padding-top: 0.1875rem;
}

.shoots__title {
    align-self: flex-start;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-decoration: none;
}

.shoots__title:hover,
.shoots__link:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.shoots__sub {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.shoots__link {
    min-width: 0;
    overflow-wrap: anywhere;
    color: inherit;
    text-decoration: none;
}

.shoots__note {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.shoots__clips {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.shoots__when {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    padding-top: 0.1875rem;
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    white-space: nowrap;
}

.shoots__relative {
    color: var(--color-muted);
}

.shoots__relative--late {
    color: var(--color-late);
    font-weight: 500;
}
</style>
