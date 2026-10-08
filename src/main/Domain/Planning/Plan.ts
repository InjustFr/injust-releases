import type { Day } from '../Shared/Day';
import { newId, type Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { GateKind } from './Gate';
import { PlanStep, type PlanStepData } from './PlanStep';
import type { PlanTemplate } from './Template/PlanTemplate';
import type { StepKey } from './Template/StepKey';

export interface PlanData {
    releaseId: Id<'Release'>;
    steps: PlanStepData[];
}

export interface SlotStep {
    readonly rank: number;
    readonly step: PlanStep;
}

const byPosition = (a: PlanStep, b: PlanStep): number => a.position() - b.position() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

export class Plan {
    private constructor(
        private readonly release: Id<'Release'>,
        private stepList: readonly PlanStep[],
    ) {}

    static generate(releaseId: Id<'Release'>, template: PlanTemplate, now: Instant): Plan {
        return new Plan(
            releaseId,
            template.steps().map((step) => PlanStep.fromTemplate(newId<'PlanStep'>(), step, now)),
        );
    }

    static empty(releaseId: Id<'Release'>): Plan {
        return new Plan(releaseId, []);
    }

    static restore(data: PlanData): Plan {
        return new Plan(data.releaseId, data.steps.map((step) => PlanStep.restore(step)).sort(byPosition));
    }

    toState(): PlanData {
        return { releaseId: this.release, steps: this.stepList.map((step) => step.toState()) };
    }

    releaseId(): Id<'Release'> {
        return this.release;
    }

    steps(): readonly PlanStep[] {
        return this.stepList;
    }

    isEmpty(): boolean {
        return this.stepList.length === 0;
    }

    step(key: StepKey): PlanStep | null {
        return this.stepList.find((step) => step.key() === key) ?? null;
    }

    deadlineOf(step: PlanStep, releaseOn: Day | null): Day | null {
        return step.deadline(releaseOn);
    }

    slotSteps(): SlotStep[] {
        return this.stepList
            .flatMap((step) => {
                const gate = step.gate();
                return gate?.kind === GateKind.Single ? [{ rank: gate.rank, step }] : [];
            })
            .sort((a, b) => a.rank - b.rank);
    }

    ordered(releaseOn: Day | null): PlanStep[] {
        return [...this.stepList].sort((a, b) => {
            const left = a.deadline(releaseOn);
            const right = b.deadline(releaseOn);
            if (left !== null && right !== null && !left.equals(right)) {
                return left.isBefore(right) ? -1 : 1;
            }
            if ((left === null) !== (right === null)) {
                return left === null ? 1 : -1;
            }
            return a.offsetDays() - b.offsetDays() || byPosition(a, b);
        });
    }

    reconcile(template: PlanTemplate, now: Instant): void {
        if (this.stepList.length === 0) {
            return;
        }
        const kept = this.stepList.flatMap((step) => {
            const key = step.key();
            if (key === null) {
                return [step];
            }
            const templateStep = template.step(key);
            if (templateStep !== null) {
                return [step.retemplated(templateStep)];
            }
            return step.isUntouched() ? [] : [step];
        });
        const present = new Set(kept.map((step) => step.key()));
        const added = template
            .steps()
            .filter((step) => !present.has(step.key))
            .map((step) => PlanStep.fromTemplate(newId<'PlanStep'>(), step, now));
        this.stepList = [...kept, ...added].sort(byPosition);
    }
}
