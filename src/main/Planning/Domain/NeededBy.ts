import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseOrder } from '../../Catalog/Domain/ReleaseOrder';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import { StageKey } from '../../Studio/Domain/StageKey';
import { Deadlines } from './Deadlines';
import { GateKind, type GatedStage } from './Gate';
import type { Plan } from './Plan';

export interface ReleasePlan {
    readonly release: Release;
    readonly plan: Plan;
}

export interface NeededByDay {
    readonly stage: GatedStage;
    readonly day: Day;
    readonly release: Release;
}

export type NeededByDays = ReadonlyMap<Id<'Song'>, readonly NeededByDay[]>;

const STAGE_ORDER: readonly GatedStage[] = [StageKey.Mixing, StageKey.Mastering];

function earlier(candidate: NeededByDay, current: NeededByDay | undefined): boolean {
    if (current === undefined) {
        return true;
    }
    if (!candidate.day.equals(current.day)) {
        return candidate.day.isBefore(current.day);
    }
    return ReleaseOrder.byDate(candidate.release, current.release) < 0;
}

function byDayThenStage(a: NeededByDay, b: NeededByDay): number {
    if (!a.day.equals(b.day)) {
        return a.day.isBefore(b.day) ? -1 : 1;
    }
    return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
}

export const NeededBy = {
    compute(releases: readonly ReleasePlan[], today: Day): NeededByDays {
        const earliest = new Map<Id<'Song'>, Map<GatedStage, NeededByDay>>();
        for (const { release, plan } of releases) {
            if (release.isOut(today)) {
                continue;
            }
            for (const step of plan.steps()) {
                const gate = step.gate();
                const day = plan.deadlineOf(step, release.releaseOn());
                if (gate?.kind !== GateKind.Stage || step.status() === WorkStatus.Skipped || day === null) {
                    continue;
                }
                const candidate: NeededByDay = { stage: gate.stage, day, release };
                for (const songId of release.songIds()) {
                    const stages = earliest.get(songId) ?? new Map<GatedStage, NeededByDay>();
                    if (earlier(candidate, stages.get(gate.stage))) {
                        stages.set(gate.stage, candidate);
                    }
                    earliest.set(songId, stages);
                }
            }
        }
        return new Map([...earliest].map(([songId, stages]) => [songId, [...stages.values()].sort(byDayThenStage)]));
    },

    isOpen(entry: NeededByDay, song: Song): boolean {
        const stage = song.stage(entry.stage);
        return stage !== null && !stage.isClosed();
    },

    isOverdue(entry: NeededByDay, song: Song, today: Day): boolean {
        const stage = song.stage(entry.stage);
        return stage !== null && Deadlines.isOverdue(stage.status(), entry.day, today);
    },

    firstOpen(entries: readonly NeededByDay[], song: Song): NeededByDay | null {
        return entries.find((entry) => NeededBy.isOpen(entry, song)) ?? null;
    },
};
