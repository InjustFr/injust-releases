import type { AgendaItemView, NextView } from '../../../../contract/views';

export type DeadlineItem = Exclude<AgendaItemView, { kind: 'post' }>;
export type StepItem = Extract<AgendaItemView, { kind: 'step' }>;
export type StageItem = Extract<AgendaItemView, { kind: 'stage' }>;
export type PostItem = Extract<AgendaItemView, { kind: 'post' }>;

type Buckets = 'overdue' | 'thisWeek' | 'nextWeek' | 'later';

export type DeadlineNextView = Omit<NextView, Buckets> & Record<Buckets, DeadlineItem[]>;

const deadlines = (items: readonly AgendaItemView[]): DeadlineItem[] => items.filter((item): item is DeadlineItem => item.kind !== 'post');

export function deadlinesOnly(view: NextView): DeadlineNextView {
    return {
        ...view,
        overdue: deadlines(view.overdue),
        thisWeek: deadlines(view.thisWeek),
        nextWeek: deadlines(view.nextWeek),
        later: deadlines(view.later),
    };
}

export type AgendaRowModel =
    { kind: 'step'; item: StepItem; nested: StageItem[] } | { kind: 'stage'; item: StageItem } | { kind: 'post'; item: PostItem };

const holds = (step: StepItem, stage: StageItem): boolean =>
    step.gate?.kind === 'stage' &&
    step.gate.stage === stage.stage &&
    step.release.id === stage.release.id &&
    step.deadline === stage.deadline;

export function agendaRows(items: readonly AgendaItemView[]): AgendaRowModel[] {
    const steps = items.filter((item): item is StepItem => item.kind === 'step');
    const stages = items.filter((item): item is StageItem => item.kind === 'stage');
    const gateOf = new Map<string, string>();
    for (const stage of stages) {
        const gate = steps.find((step) => holds(step, stage));
        if (gate !== undefined) {
            gateOf.set(stage.id, gate.id);
        }
    }
    return items.flatMap((item): AgendaRowModel[] => {
        if (item.kind === 'post') {
            return [{ kind: 'post', item }];
        }
        if (item.kind === 'step') {
            return [{ kind: 'step', item, nested: stages.filter((stage) => gateOf.get(stage.id) === item.id) }];
        }
        return gateOf.has(item.id) ? [] : [{ kind: 'stage', item }];
    });
}

export function itemKey(item: AgendaItemView): string {
    return item.kind === 'post' ? `post:${item.post.key}` : `${item.kind}:${item.id}`;
}

export function dayOf(item: AgendaItemView): string {
    return item.kind === 'post' ? item.post.day : item.deadline;
}
