import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { OptionalText } from '../../Shared/Domain/OptionalText';
import { Title } from '../../Shared/Domain/Title';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { EmptyStepTitle } from './Exception/EmptyStepTitle';
import { OffsetOutOfRange } from './Exception/OffsetOutOfRange';
import type { Gate } from './Gate';
import type { PlanPhase } from './PlanPhase';
import type { TemplateStep } from './Template/PlanTemplate';
import { StepCatalogue } from './Template/StepCatalogue';
import type { StepKey } from './Template/StepKey';

export const STEP_TITLE_MAX = 120;
export const STEP_NOTES_MAX = 2000;
export const STEP_OFFSET_MIN = -730;
export const STEP_OFFSET_MAX = 365;

export function checkedOffset(offsetDays: number): number {
    if (!Number.isInteger(offsetDays) || offsetDays < STEP_OFFSET_MIN || offsetDays > STEP_OFFSET_MAX) {
        throw new OffsetOutOfRange(STEP_OFFSET_MIN, STEP_OFFSET_MAX);
    }
    return offsetDays;
}

function customTitle(raw: string | null): string {
    const title = raw === null ? '' : Title.normalize(raw, STEP_TITLE_MAX);
    if (title === '') {
        throw new EmptyStepTitle();
    }
    return title;
}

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

    static custom(id: Id<'PlanStep'>, title: string, phase: PlanPhase, offsetDays: number, position: number, now: Instant): PlanStep {
        return new PlanStep({
            id,
            key: null,
            title: customTitle(title),
            notes: null,
            phase,
            offsetDays: checkedOffset(offsetDays),
            pinnedOn: null,
            moved: false,
            status: WorkStatus.Todo,
            position,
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

    isGated(): boolean {
        return this.gate() !== null;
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

    withStatus(status: WorkStatus, now: Instant): PlanStep {
        if (status === this.data.status) {
            return this;
        }
        return new PlanStep({ ...this.data, status, completedAt: WorkStatuses.isClosed(status) ? now : null });
    }

    edited(title: string | null, notes: string | null): PlanStep {
        const normalized = title === null ? '' : Title.normalize(title, STEP_TITLE_MAX);
        return new PlanStep({
            ...this.data,
            title: this.data.key === null ? customTitle(normalized) : normalized === '' ? null : normalized,
            notes: OptionalText.of(notes, STEP_NOTES_MAX),
        });
    }

    movedTo(offsetDays: number): PlanStep {
        return new PlanStep({ ...this.data, offsetDays: checkedOffset(offsetDays), pinnedOn: null, moved: true });
    }

    pinnedAt(day: Day): PlanStep {
        return new PlanStep({ ...this.data, pinnedOn: day, moved: true });
    }

    unpinned(releaseOn: Day | null): PlanStep {
        const pinned = this.data.pinnedOn;
        if (pinned === null) {
            return this;
        }
        const offsetDays = releaseOn === null ? this.data.offsetDays : checkedOffset(releaseOn.daysUntil(pinned));
        return new PlanStep({ ...this.data, offsetDays, pinnedOn: null });
    }
}
