import type { DayString, PlanPhase, PlanStepView, WorkStatus } from '../../../../contract/views';
import { addDays, daysBetween } from '../dates/days';

const WEEK = 7;

export interface PlanWeek {
    index: number;
    end: DayString | null;
    steps: PlanStepView[];
    releaseDay: PlanStepView[] | null;
    todayAt: number | null;
    closed: boolean;
    past: boolean;
}

export type PlanSection = { kind: 'week'; week: PlanWeek } | { kind: 'collapsed'; weeks: PlanWeek[] };

export interface PlanLayout {
    sections: PlanSection[];
    today: 'top' | 'inside' | 'end' | null;
    allClosed: boolean;
}

export const isClosedStatus = (status: WorkStatus): boolean => status === 'done' || status === 'skipped';
export const isOpenStatus = (status: WorkStatus): boolean => !isClosedStatus(status);

export const weekOf = (daysFromRelease: number): number => Math.ceil(daysFromRelease / WEEK) || 0;

export function daysFromRelease(step: Pick<PlanStepView, 'deadline' | 'offsetDays'>, releaseOn: DayString | null): number {
    return releaseOn !== null && step.deadline !== null ? daysBetween(releaseOn, step.deadline) : step.offsetDays;
}

function grouped(steps: readonly PlanStepView[], releaseOn: DayString | null): Map<number, PlanStepView[]> {
    const weeks = new Map<number, PlanStepView[]>();
    for (const step of steps) {
        const index = weekOf(daysFromRelease(step, releaseOn));
        weeks.set(index, [...(weeks.get(index) ?? []), step]);
    }
    if (releaseOn === null) {
        for (const [index, list] of weeks) {
            weeks.set(
                index,
                list
                    .map((step, position) => ({ step, position }))
                    .sort((a, b) => a.step.offsetDays - b.step.offsetDays || a.position - b.position)
                    .map(({ step }) => step),
            );
        }
    }
    return weeks;
}

function sectionsOf(weeks: readonly PlanWeek[]): PlanSection[] {
    const sections: PlanSection[] = [];
    let run: PlanWeek[] = [];
    const flush = (): void => {
        if (run.some((week) => week.steps.length + (week.releaseDay?.length ?? 0) > 0)) {
            sections.push({ kind: 'collapsed', weeks: run });
        } else {
            sections.push(...run.map((week): PlanSection => ({ kind: 'week', week })));
        }
        run = [];
    };
    for (const week of weeks) {
        if (week.past && week.closed) {
            run.push(week);
            continue;
        }
        flush();
        sections.push({ kind: 'week', week });
    }
    flush();
    return sections;
}

export function planLayout(steps: readonly PlanStepView[], releaseOn: DayString | null, today: DayString): PlanLayout {
    if (steps.length === 0) {
        return { sections: [], today: null, allClosed: false };
    }
    const byWeek = grouped(steps, releaseOn);
    const indexes = [...byWeek.keys(), 0];
    const first = Math.min(...indexes);
    const last = Math.max(...indexes);
    const allClosed = steps.every((step) => isClosedStatus(step.status));
    const todayWeek = releaseOn === null || allClosed ? null : weekOf(daysBetween(releaseOn, today));
    const weeks: PlanWeek[] = [];
    for (let index = first; index <= last; index += 1) {
        const all = byWeek.get(index) ?? [];
        const end = releaseOn === null ? null : addDays(releaseOn, index * WEEK);
        const onDay = index === 0 ? all.filter((step) => daysFromRelease(step, releaseOn) === 0) : null;
        const rest = index === 0 ? all.filter((step) => daysFromRelease(step, releaseOn) !== 0) : all;
        weeks.push({
            index,
            end,
            steps: rest,
            releaseDay: onDay,
            todayAt:
                todayWeek === index ? rest.filter((step) => step.deadline !== null && daysBetween(step.deadline, today) > 0).length : null,
            closed: all.every((step) => isClosedStatus(step.status)),
            past: end !== null && daysBetween(end, today) > 0,
        });
    }
    return {
        sections: allClosed ? [{ kind: 'collapsed', weeks }] : sectionsOf(weeks),
        today: todayWeek === null ? null : todayWeek < first ? 'top' : todayWeek > last ? 'end' : 'inside',
        allClosed,
    };
}

export function nextOpenStep(steps: readonly PlanStepView[], today: DayString): PlanStepView | null {
    const open = steps.filter((step) => isOpenStatus(step.status));
    return open.find((step) => step.deadline !== null && daysBetween(today, step.deadline) >= 0) ?? open[0] ?? null;
}

export const PHASE_ORDER: readonly PlanPhase[] = ['production', 'visuals', 'distribution', 'pitching', 'promotion', 'release', 'review'];

export function planByPhase(steps: readonly PlanStepView[]): { phase: PlanPhase; steps: PlanStepView[] }[] {
    return PHASE_ORDER.map((phase) => ({ phase, steps: steps.filter((step) => step.phase === phase) })).filter(
        (group) => group.steps.length > 0,
    );
}

export function nextOnPlan(steps: readonly PlanStepView[], limit = 3): PlanStepView[] {
    const late = steps.filter((step) => step.overdue);
    const coming = steps.filter((step) => !step.overdue && isOpenStatus(step.status)).slice(0, limit);
    return [...late, ...coming];
}

export function weekSectionOf(layout: PlanLayout, stepId: string): number | null {
    const index = layout.sections.findIndex((section) =>
        (section.kind === 'week' ? [section.week] : section.weeks).some(
            (week) => week.steps.some((step) => step.id === stepId) || (week.releaseDay ?? []).some((step) => step.id === stepId),
        ),
    );
    return index === -1 ? null : index;
}

export function collapsedWeeks(layout: PlanLayout): Set<number> {
    return new Set(layout.sections.flatMap((section) => (section.kind === 'collapsed' ? section.weeks.map((week) => week.index) : [])));
}

function splitRun(weeks: readonly PlanWeek[], frozen: ReadonlySet<number>): PlanSection[] {
    const sections: PlanSection[] = [];
    let run: PlanWeek[] = [];
    for (const week of weeks) {
        if (frozen.has(week.index)) {
            run.push(week);
            continue;
        }
        if (run.length > 0) {
            sections.push({ kind: 'collapsed', weeks: run });
            run = [];
        }
        sections.push({ kind: 'week', week });
    }
    if (run.length > 0) {
        sections.push({ kind: 'collapsed', weeks: run });
    }
    return sections;
}

export function keepCollapsed(layout: PlanLayout, frozen: ReadonlySet<number>): PlanLayout {
    return {
        ...layout,
        sections: layout.sections.flatMap((section) => (section.kind === 'collapsed' ? splitRun(section.weeks, frozen) : [section])),
    };
}
