import { StageKey } from '../../Studio/Domain/StageKey';

export const GateKind = {
    Stage: 'stage',
    Single: 'single',
} as const;
export type GateKind = (typeof GateKind)[keyof typeof GateKind];

export type GatedStage = typeof StageKey.Mixing | typeof StageKey.Mastering;

export type Gate =
    { readonly kind: typeof GateKind.Stage; readonly stage: GatedStage } | { readonly kind: typeof GateKind.Single; readonly rank: number };

export const Gates = {
    stage(stage: GatedStage): Gate {
        return { kind: GateKind.Stage, stage };
    },

    single(rank: number): Gate {
        return { kind: GateKind.Single, rank };
    },

    isGatedStage(raw: string): raw is GatedStage {
        return raw === StageKey.Mixing || raw === StageKey.Mastering;
    },
};
