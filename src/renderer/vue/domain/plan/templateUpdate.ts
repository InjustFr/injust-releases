import type { TemplateUpdateStepView } from '../../../../contract/views';

export type TemplateTicks = Record<string, boolean>;

export interface TemplateUpdateCounts {
    todo: number;
    skipped: number;
}

export function initialTicks(steps: readonly TemplateUpdateStepView[]): TemplateTicks {
    return Object.fromEntries(steps.map((step) => [step.templateKey, !step.past]));
}

const ticked = (ticks: TemplateTicks, step: TemplateUpdateStepView): boolean => ticks[step.templateKey] ?? !step.past;

export function templateUpdateCounts(steps: readonly TemplateUpdateStepView[], ticks: TemplateTicks): TemplateUpdateCounts {
    const todo = steps.filter((step) => ticked(ticks, step)).length;
    return { todo, skipped: steps.length - todo };
}

export function skippedKeys(steps: readonly TemplateUpdateStepView[], ticks: TemplateTicks): string[] {
    return steps.filter((step) => !ticked(ticks, step)).map((step) => step.templateKey);
}
