import type { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { Gate } from '../Gate';
import type { PlanPhase } from '../PlanPhase';
import type { StepKey } from './StepKey';

export interface TemplateStep {
    readonly key: StepKey;
    readonly phase: PlanPhase;
    readonly offsetDays: number;
    readonly position: number;
    readonly gate: Gate | null;
}

export interface PlanTemplate {
    readonly type: ReleaseType;
    steps(): TemplateStep[];
    step(key: StepKey): TemplateStep | null;
}
