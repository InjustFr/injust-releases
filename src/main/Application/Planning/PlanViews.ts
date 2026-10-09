import type {
    ClipCountView,
    FileLinkView,
    GateView,
    PlanCountsView,
    PlanStepView,
    PlanView,
    ShootNoteView,
    StepVideoView,
    TemplateUpdateStepView,
    VideoMissing,
} from '../../../contract/views';
import type { Release } from '../../Domain/Catalog/Release';
import { Deadlines } from '../../Domain/Planning/Deadlines';
import { GateKind } from '../../Domain/Planning/Gate';
import { GateEvaluator, type GateContext, type GateResult } from '../../Domain/Planning/GateEvaluator';
import type { Plan } from '../../Domain/Planning/Plan';
import type { PlanStep } from '../../Domain/Planning/PlanStep';
import { PlanTemplates } from '../../Domain/Planning/Template/PlanTemplates';
import { StepKey } from '../../Domain/Planning/Template/StepKey';
import { StepPosts } from '../../Domain/Publishing/StepPosts';
import type { Day } from '../../Domain/Shared/Day';
import { WorkStatuses, type WorkStatus } from '../../Domain/Shared/WorkStatus';
import { releaseRef } from '../Catalog/ReleaseRef';

export interface StepReading {
    readonly step: PlanStep;
    readonly status: WorkStatus;
    readonly deadline: Day | null;
    readonly gate: GateResult | null;
    readonly overdue: boolean;
    readonly dueSoon: boolean;
}

function gateView(gate: GateResult, today: Day): GateView {
    if (gate.kind === GateKind.Stage) {
        return {
            kind: GateKind.Stage,
            stage: gate.stage,
            satisfied: gate.satisfied,
            songs: gate.songs.map(({ song, status }) => ({ id: song.id(), title: song.title(), status })),
        };
    }
    return {
        kind: GateKind.Single,
        rank: gate.rank,
        satisfied: gate.satisfied,
        single: gate.single === null ? null : releaseRef(gate.single, today),
    };
}

export type StepFiles = (stepId: string) => FileLinkView[];

export type StepShoot = (step: PlanStep) => ShootNoteView | null;

export type StepVideo = (step: PlanStep) => StepVideoView | null;

export type StepClips = (step: PlanStep) => ClipCountView | null;

export interface PlanExtras {
    readonly files: StepFiles;
    readonly shoot: StepShoot;
    readonly video: StepVideo;
    readonly clips?: StepClips;
    readonly plan: Plan | null;
}

const NO_EXTRAS: PlanExtras = { files: () => [], shoot: () => null, video: () => null, clips: () => null, plan: null };

function videoMissing(step: PlanStep, release: Release, deadline: Day | null): VideoMissing | null {
    if (StepPosts.kindOf(step.key()) === null) {
        return null;
    }
    if (release.tracks().length === 0) {
        return 'no_tracks';
    }
    return deadline === null ? 'no_date' : null;
}

function templateUpdate(plan: Plan, release: Release, today: Day): PlanView['templateUpdate'] {
    const releaseOn = release.releaseOn();
    const steps = plan
        .newTemplateSteps(PlanTemplates.for(release.type()))
        .sort((a, b) => a.offsetDays - b.offsetDays || a.position - b.position)
        .map((step): TemplateUpdateStepView => {
            const deadline = releaseOn === null ? null : releaseOn.plus(step.offsetDays);
            return {
                templateKey: step.key,
                phase: step.phase,
                offsetDays: step.offsetDays,
                deadline: deadline?.toString() ?? null,
                past: deadline?.isBefore(today) ?? false,
            };
        });
    return steps.length === 0 ? null : { steps };
}

function stepView(reading: StepReading, release: Release, today: Day, extras: PlanExtras): PlanStepView {
    const { step } = reading;
    const key = step.key();
    return {
        id: step.id(),
        templateKey: step.key(),
        title: step.title(),
        notes: step.notes(),
        phase: step.phase(),
        offsetDays: step.offsetDays(),
        deadline: reading.deadline?.toString() ?? null,
        pinnedOn: step.pinnedOn()?.toString() ?? null,
        templateOffsetDays: key === null ? null : (PlanTemplates.for(release.type()).step(key)?.offsetDays ?? null),
        moved: step.isMoved(),
        status: reading.status,
        completedAt: step.completedAt()?.toString() ?? null,
        overdue: reading.overdue,
        dueSoon: reading.dueSoon,
        deletable: !step.isTemplate(),
        gate: reading.gate === null ? null : gateView(reading.gate, today),
        files: extras.files(step.id()),
        shoot: extras.shoot(step),
        video: extras.video(step),
        videoMissing: videoMissing(step, release, reading.deadline),
        review: key === StepKey.PromoCheckpoint && release.tracks().length > 0,
        clips: extras.clips?.(step) ?? null,
    };
}

export const PlanViews = {
    gate(gate: GateResult, today: Day): GateView {
        return gateView(gate, today);
    },

    read(plan: Plan, release: Release, context: GateContext): StepReading[] {
        const releaseOn = release.releaseOn();
        const { today } = context;
        return plan.ordered(releaseOn).map((step) => {
            const rule = step.gate();
            const gate = rule === null ? null : GateEvaluator.evaluate(rule, context);
            const status = step.effectiveStatus(gate?.satisfied ?? null);
            const deadline = plan.deadlineOf(step, releaseOn);
            return {
                step,
                status,
                deadline,
                gate,
                overdue: Deadlines.isOverdue(status, deadline, today),
                dueSoon: Deadlines.isDueSoon(status, deadline, today),
            };
        });
    },

    counts(readings: readonly StepReading[], today: Day): PlanCountsView {
        const upcoming = readings.flatMap((reading) =>
            WorkStatuses.isOpen(reading.status) && reading.deadline !== null && !reading.deadline.isBefore(today) ? [reading.deadline] : [],
        );
        const next = upcoming.reduce<Day | null>((earliest, day) => (earliest === null || day.isBefore(earliest) ? day : earliest), null);
        return {
            total: readings.length,
            closed: readings.filter((reading) => WorkStatuses.isClosed(reading.status)).length,
            overdue: readings.filter((reading) => reading.overdue).length,
            nextDeadline: next?.toString() ?? null,
        };
    },

    view(readings: readonly StepReading[], release: Release, today: Day, extras: PlanExtras = NO_EXTRAS): PlanView {
        return {
            scheduled: release.releaseOn() !== null,
            overdueCount: readings.filter((reading) => reading.overdue).length,
            steps: readings.map((reading) => stepView(reading, release, today, extras)),
            templateUpdate: extras.plan === null ? null : templateUpdate(extras.plan, release, today),
        };
    },
};
