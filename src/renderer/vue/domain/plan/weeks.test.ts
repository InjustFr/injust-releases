import { describe, expect, it } from 'vitest';
import type { PlanStepView } from '../../../../contract/views';
import { addDays } from '../dates/days';
import {
    collapsedWeeks,
    keepCollapsed,
    nextOnPlan,
    nextOpenStep,
    planByPhase,
    planLayout,
    weekOf,
    weekSectionOf,
    type PlanSection,
} from './weeks';

const D = '2027-09-17';
const TODAY = '2027-07-01';

const step = (id: string, offsetDays: number, over: Partial<PlanStepView> = {}): PlanStepView => ({
    id,
    templateKey: id,
    title: null,
    notes: null,
    phase: 'promotion',
    offsetDays,
    deadline: addDays(D, offsetDays),
    pinnedOn: null,
    templateOffsetDays: offsetDays,
    moved: false,
    status: 'todo',
    completedAt: null,
    overdue: false,
    dueSoon: false,
    deletable: false,
    gate: null,
    files: [],
    shoot: null,
    video: null,
    videoMissing: null,
    review: false,
    clips: null,
    ...over,
});

const demo = (): PlanStepView[] => [
    step('visual_brief', -98, { status: 'done', phase: 'visuals' }),
    step('photo_shoot', -84, { overdue: true, phase: 'visuals' }),
    step('mix_approved', -70, { phase: 'production' }),
    step('instrumental_bounced', -70, { phase: 'production' }),
    step('countdown_posted', -3),
    step('links_updated', 0, { phase: 'release' }),
    step('release_posts', 0, { phase: 'release' }),
    step('comments_answered', 2, { phase: 'review' }),
    step('stats_reviewed', 28, { phase: 'review' }),
];

const describeSection = (section: PlanSection): string =>
    section.kind === 'collapsed'
        ? `collapsed ${section.weeks.map((week) => week.index).join(',')}`
        : `${String(section.week.index)}:${section.week.steps.map((entry) => entry.id).join('+')}${
              section.week.releaseDay === null ? '' : `|D:${section.week.releaseDay.map((entry) => entry.id).join('+')}`
          }`;

describe('weekOf', () => {
    it('numbers weeks so that each one closes on D’s weekday, D closing week 0', () => {
        expect([weekOf(-98), weekOf(-84), weekOf(-78), weekOf(-77), weekOf(-7), weekOf(-6), weekOf(-3), weekOf(0)]).toEqual([
            -14, -12, -11, -11, -1, 0, 0, 0,
        ]);
        expect([weekOf(1), weekOf(2), weekOf(7), weekOf(8), weekOf(28)]).toEqual([1, 1, 1, 2, 4]);
    });
});

describe('planLayout', () => {
    it('draws every week from the first step to the last, with release day closing week 0', () => {
        const layout = planLayout(demo(), D, TODAY);
        expect(layout.sections.map(describeSection)).toEqual([
            'collapsed -14,-13',
            '-12:photo_shoot',
            '-11:',
            '-10:mix_approved+instrumental_bounced',
            '-9:',
            '-8:',
            '-7:',
            '-6:',
            '-5:',
            '-4:',
            '-3:',
            '-2:',
            '-1:',
            '0:countdown_posted|D:links_updated+release_posts',
            '1:comments_answered',
            '2:',
            '3:',
            '4:stats_reviewed',
        ]);
        const weeks = layout.sections.flatMap((section) => (section.kind === 'week' ? [section.week] : section.weeks));
        expect(weeks.find((week) => week.index === -10)?.end).toBe('2027-07-09');
        expect(weeks.find((week) => week.index === 0)?.end).toBe(D);
        expect(layout).toMatchObject({ today: 'inside', allClosed: false });
    });

    it('places the today rule in its own week, after the steps due before today', () => {
        const steps = [step('photo_shoot', -84, { overdue: true }), step('a', -79, { overdue: true }), step('b', -77), step('c', -70)];
        const layout = planLayout(steps, D, TODAY);
        const weeks = layout.sections.flatMap((section) => (section.kind === 'week' ? [section.week] : section.weeks));
        expect(weeks.map((week) => [week.index, week.todayAt])).toEqual([
            [-12, null],
            [-11, 1],
            [-10, null],
            ...Array.from({ length: 10 }, (_, index) => [index - 9, null]),
        ]);
        expect(layout.today).toBe('inside');
    });

    it('puts the today rule before the release-day row on release day, and at the top or the end outside the plan', () => {
        const onDay = planLayout([step('countdown_posted', -3), step('links_updated', 0)], D, D);
        const week = onDay.sections.flatMap((section) => (section.kind === 'week' ? [section.week] : section.weeks)).at(-1);
        expect([week?.todayAt, week?.steps.length]).toEqual([1, 1]);
        expect(planLayout([step('a', -14), step('b', 7)], D, '2027-01-01').today).toBe('top');
        expect(planLayout([step('a', -14), step('b', 7)], D, '2027-12-01').today).toBe('end');
    });

    it('collapses a single past week that is all done, but never a week that is still open', () => {
        const steps = [step('done', -84, { status: 'skipped' }), step('open', -77, { overdue: true }), step('next', -70)];
        expect(planLayout(steps, D, TODAY).sections.slice(0, 3).map(describeSection)).toEqual(['collapsed -12', '-11:open', '-10:next']);
    });

    it('collapses every week once every step is closed, without a today rule', () => {
        const steps = demo().map((entry) => ({ ...entry, status: 'done' as const, overdue: false }));
        const layout = planLayout(steps, D, TODAY);
        expect(layout.sections.map(describeSection)).toEqual(['collapsed -14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4']);
        expect([layout.today, layout.allClosed]).toEqual([null, true]);
    });

    it('groups an unscheduled plan by offset only, pinned steps by their offset, with no today rule', () => {
        const steps = [
            step('a', -42, { deadline: null }),
            step('pinned', -45, { deadline: '2026-11-06', pinnedOn: '2026-11-06' }),
            step('b', 0, { deadline: null }),
        ];
        const layout = planLayout(steps, null, TODAY);
        expect(layout.sections.map(describeSection)).toEqual(['-6:pinned+a', '-5:', '-4:', '-3:', '-2:', '-1:', '0:|D:b']);
        expect(layout.today).toBeNull();
        const weeks = layout.sections.flatMap((section) => (section.kind === 'week' ? [section.week] : section.weeks));
        expect(weeks.every((week) => week.end === null && !week.past)).toBe(true);
    });

    it('is empty for an empty plan', () => {
        expect(planLayout([], D, TODAY)).toEqual({ sections: [], today: null, allClosed: false });
    });

    it('finds the section holding a step', () => {
        const layout = planLayout(demo(), D, TODAY);
        expect(weekSectionOf(layout, 'visual_brief')).toBe(0);
        expect(weekSectionOf(layout, 'release_posts')).toBe(13);
        expect(weekSectionOf(layout, 'nope')).toBeNull();
    });
});

describe('plan helpers', () => {
    it('names the next open step from today on, or the first late one', () => {
        expect(nextOpenStep(demo(), TODAY)?.id).toBe('mix_approved');
        expect(nextOpenStep([step('late', -84, { overdue: true })], TODAY)?.id).toBe('late');
        expect(nextOpenStep([step('done', -84, { status: 'done' })], TODAY)).toBeNull();
    });

    it('groups steps by phase in the phase order, leaving empty phases out', () => {
        expect(planByPhase(demo()).map((group) => [group.phase, group.steps.length])).toEqual([
            ['production', 2],
            ['visuals', 2],
            ['promotion', 1],
            ['release', 2],
            ['review', 2],
        ]);
    });

    it('lists the late steps first, then the next three open ones', () => {
        expect(nextOnPlan(demo()).map((entry) => entry.id)).toEqual([
            'photo_shoot',
            'mix_approved',
            'instrumental_bounced',
            'countdown_posted',
        ]);
    });
});

describe('collapsing while the plan is open', () => {
    it('keeps a week open when its last step is ticked, and collapses only what was collapsed when the plan opened', () => {
        const opened = planLayout(demo(), D, TODAY);
        const frozen = collapsedWeeks(opened);
        expect([...frozen]).toEqual([-14, -13]);
        const ticked = demo().map((entry) => (entry.id === 'photo_shoot' ? { ...entry, status: 'done' as const, overdue: false } : entry));
        const live = planLayout(ticked, D, TODAY);
        expect(live.sections[0]?.kind === 'collapsed' ? live.sections[0].weeks.length : 0).toBe(3);
        expect(keepCollapsed(live, frozen).sections.slice(0, 3).map(describeSection)).toEqual([
            'collapsed -14,-13',
            '-12:photo_shoot',
            '-11:',
        ]);
        expect(keepCollapsed(opened, frozen).sections.map(describeSection)).toEqual(opened.sections.map(describeSection));
    });
});
