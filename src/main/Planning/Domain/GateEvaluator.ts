import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseOrder } from '../../Catalog/Domain/ReleaseOrder';
import type { Day } from '../../Shared/Domain/Day';
import { WorkStatuses, type WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import { GateKind, type Gate, type GatedStage } from './Gate';

export interface GateContext {
    readonly songs: readonly Song[];
    readonly singles: readonly Release[];
    readonly today: Day;
}

export interface GatedSong {
    readonly song: Song;
    readonly status: WorkStatus | null;
}

export type GateResult =
    | { readonly kind: typeof GateKind.Stage; readonly stage: GatedStage; readonly satisfied: boolean; readonly songs: GatedSong[] }
    | { readonly kind: typeof GateKind.Single; readonly rank: number; readonly satisfied: boolean; readonly single: Release | null };

export const GateEvaluator = {
    evaluate(gate: Gate, context: GateContext): GateResult {
        if (gate.kind === GateKind.Stage) {
            const songs = context.songs.map((song) => ({ song, status: song.stage(gate.stage)?.status() ?? null }));
            const satisfied = songs.length > 0 && songs.every(({ status }) => status === null || WorkStatuses.isClosed(status));
            return { kind: GateKind.Stage, stage: gate.stage, satisfied, songs };
        }
        const out = context.singles.filter((single) => single.isOut(context.today)).length;
        return {
            kind: GateKind.Single,
            rank: gate.rank,
            satisfied: out >= gate.rank,
            single: ReleaseOrder.scheduled(context.singles)[gate.rank - 1] ?? null,
        };
    },
};
