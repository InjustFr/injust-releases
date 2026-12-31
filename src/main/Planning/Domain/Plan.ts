import type { Day } from '../../Shared/Domain/Day';
import { NotFound, NotFoundSubject } from '../../Shared/Domain/Exception/NotFound';
import { newId, type Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import { GatedStepIsAutomatic } from './Exception/GatedStepIsAutomatic';
import { PlanNeedsReleaseDate } from './Exception/PlanNeedsReleaseDate';
import { TemplateStepNotDeletable } from './Exception/TemplateStepNotDeletable';
import { GateKind } from './Gate';
import type { PlanPhase } from './PlanPhase';
import { PlanStep, type PlanStepData } from './PlanStep';
import type { PlanTemplate, TemplateStep } from './Template/PlanTemplate';
import { StepCatalogue } from './Template/StepCatalogue';
import type { StepKey } from './Template/StepKey';

export interface PlanData {
    releaseId: Id<'Release'>;
    steps: PlanStepData[];
}

export interface SlotStep {
    readonly rank: number;
    readonly step: PlanStep;
}

export type CatchUpStatus = typeof WorkStatus.Done | typeof WorkStatus.Skipped;

export const CATCH_UP_STATUSES: readonly CatchUpStatus[] = [WorkStatus.Done, WorkStatus.Skipped];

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

    step(key: StepKey): PlanStep | null {
        return this.stepList.find((step) => step.key() === key) ?? null;
    }

    stepById(stepId: Id<'PlanStep'>): PlanStep {
        const step = this.stepList.find((candidate) => candidate.id() === stepId);
        if (step === undefined) {
            throw new NotFound(NotFoundSubject.Step, stepId);
        }
        return step;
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

    setStepStatus(stepId: Id<'PlanStep'>, status: WorkStatus, now: Instant): void {
        const step = this.stepById(stepId);
        if (step.isGated() && (status === WorkStatus.Done || status === WorkStatus.InProgress)) {
            throw new GatedStepIsAutomatic();
        }
        this.replace(step.withStatus(status, now));
    }

    addStep(id: Id<'PlanStep'>, title: string, phase: PlanPhase, offsetDays: number, now: Instant): PlanStep {
        const last = this.stepList.reduce((max, step) => Math.max(max, step.position()), StepCatalogue.entries().length - 1);
        const step = PlanStep.custom(id, title, phase, offsetDays, last + 1, now);
        this.stepList = [...this.stepList, step];
        return step;
    }

    addStepOn(id: Id<'PlanStep'>, title: string, phase: PlanPhase, deadline: Day, releaseOn: Day | null, now: Instant): PlanStep {
        if (releaseOn === null) {
            throw new PlanNeedsReleaseDate();
        }
        return this.addStep(id, title, phase, releaseOn.daysUntil(deadline), now);
    }

    editStep(stepId: Id<'PlanStep'>, title: string | null, notes: string | null): void {
        this.replace(this.stepById(stepId).edited(title, notes));
    }

    moveStep(stepId: Id<'PlanStep'>, deadline: Day, releaseOn: Day | null): void {
        const step = this.stepById(stepId);
        if (releaseOn === null) {
            throw new PlanNeedsReleaseDate();
        }
        this.replace(step.movedTo(releaseOn.daysUntil(deadline)));
    }

    pinStep(stepId: Id<'PlanStep'>, day: Day | null, releaseOn: Day | null): void {
        const step = this.stepById(stepId);
        this.replace(day === null ? step.unpinned(releaseOn) : step.pinnedAt(day));
    }

    deleteStep(stepId: Id<'PlanStep'>): void {
        const step = this.stepById(stepId);
        if (step.isTemplate()) {
            throw new TemplateStepNotDeletable();
        }
        this.stepList = this.stepList.filter((candidate) => candidate !== step);
    }

    reconcile(template: PlanTemplate, now: Instant, withFiles: ReadonlySet<Id<'PlanStep'>> = new Set()): void {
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
            return step.isUntouched() && !withFiles.has(step.id()) ? [] : [step];
        });
        this.stepList = [...kept, ...this.missing(kept, template, now)].sort(byPosition);
    }

    restoreTemplateSteps(template: PlanTemplate, skip: ReadonlySet<StepKey>, now: Instant): number {
        const added = this.missing(this.stepList, template, now).map((step) => {
            const key = step.key();
            return key !== null && skip.has(key) ? step.withStatus(WorkStatus.Skipped, now) : step;
        });
        this.stepList = [...this.stepList, ...added].sort(byPosition);
        return added.length;
    }

    newTemplateSteps(template: PlanTemplate): TemplateStep[] {
        if (this.stepList.length === 0) {
            return [];
        }
        const present = new Set(this.stepList.map((step) => step.key()));
        return template.steps().filter((step) => !present.has(step.key));
    }

    catchUp(status: CatchUpStatus, releaseOn: Day | null, today: Day, now: Instant): number {
        let closed = 0;
        this.stepList = this.stepList.map((step) => {
            const deadline = step.deadline(releaseOn);
            if (step.isGated() || !step.isOpen() || deadline?.isBefore(today) !== true) {
                return step;
            }
            closed += 1;
            return step.withStatus(status, now);
        });
        return closed;
    }

    private missing(steps: readonly PlanStep[], template: PlanTemplate, now: Instant): PlanStep[] {
        const present = new Set(steps.map((step) => step.key()));
        return template
            .steps()
            .filter((step) => !present.has(step.key))
            .map((step) => PlanStep.fromTemplate(newId<'PlanStep'>(), step, now));
    }

    private replace(step: PlanStep): void {
        this.stepList = this.stepList.map((candidate) => (candidate.id() === step.id() ? step : candidate));
    }
}
