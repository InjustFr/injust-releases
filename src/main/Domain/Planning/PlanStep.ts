import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { WorkStatus, WorkStatuses } from '../Shared/WorkStatus';
import type { Gate } from './Gate';
import type { PlanPhase } from './PlanPhase';
import type { TemplateStep } from './Template/PlanTemplate';
import { StepCatalogue } from './Template/StepCatalogue';
import type { StepKey } from './Template/StepKey';

export const STEP_TITLE_MAX = 120;
export const STEP_NOTES_MAX = 2000;
export const STEP_OFFSET_MIN = -730;
export const STEP_OFFSET_MAX = 365;

export interface PlanStepData {
    id: Id<'PlanStep'>;
    key: StepKey | null;
    title: string | null;
    notes: string | null;
    phase: PlanPhase;
    offsetDays: number;
    pinnedOn: Day | null;
    moved: boolean;
    status: WorkStatus;
    position: number;
    completedAt: Instant | null;
    createdAt: Instant;
}

export class PlanStep {
    private constructor(private readonly data: PlanStepData) {}

    static fromTemplate(id: Id<'PlanStep'>, step: TemplateStep, now: Instant): PlanStep {
        return new PlanStep({
            id,
            key: step.key,
            title: null,
            notes: null,
            phase: step.phase,
            offsetDays: step.offsetDays,
            pinnedOn: null,
            moved: false,
            status: WorkStatus.Todo,
            position: step.position,
            completedAt: null,
            createdAt: now,
        });
    }

    static restore(data: PlanStepData): PlanStep {
        return new PlanStep({ ...data });
    }

    toState(): PlanStepData {
        return { ...this.data };
    }

    id(): Id<'PlanStep'> {
        return this.data.id;
    }

    key(): StepKey | null {
        return this.data.key;
    }

    title(): string | null {
        return this.data.title;
    }

    notes(): string | null {
        return this.data.notes;
    }

    phase(): PlanPhase {
        return this.data.phase;
    }

    offsetDays(): number {
        return this.data.offsetDays;
    }

    pinnedOn(): Day | null {
        return this.data.pinnedOn;
    }

    isMoved(): boolean {
        return this.data.moved;
    }

    status(): WorkStatus {
        return this.data.status;
    }

    position(): number {
        return this.data.position;
    }

    completedAt(): Instant | null {
        return this.data.completedAt;
    }

    createdAt(): Instant {
        return this.data.createdAt;
    }

    gate(): Gate | null {
        return StepCatalogue.gateOf(this.data.key);
    }

    isTemplate(): boolean {
        return this.data.key !== null;
    }

    isOpen(): boolean {
        return WorkStatuses.isOpen(this.data.status);
    }

    isUntouched(): boolean {
        return (
            this.data.status === WorkStatus.Todo &&
            !this.data.moved &&
            this.data.pinnedOn === null &&
            this.data.title === null &&
            this.data.notes === null
        );
    }

    effectiveStatus(gateSatisfied: boolean | null): WorkStatus {
        if (gateSatisfied === null || this.data.status === WorkStatus.Skipped) {
            return this.data.status;
        }
        return gateSatisfied ? WorkStatus.Done : WorkStatus.Todo;
    }

    deadline(releaseOn: Day | null): Day | null {
        if (this.data.pinnedOn !== null) {
            return this.data.pinnedOn;
        }
        return releaseOn === null ? null : releaseOn.plus(this.data.offsetDays);
    }

    retemplated(step: TemplateStep): PlanStep {
        if (this.data.moved) {
            return this;
        }
        return new PlanStep({ ...this.data, phase: step.phase, offsetDays: step.offsetDays, position: step.position });
    }
}
