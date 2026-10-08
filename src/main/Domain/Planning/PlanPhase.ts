export const PlanPhase = {
    Production: 'production',
    Visuals: 'visuals',
    Distribution: 'distribution',
    Pitching: 'pitching',
    Promotion: 'promotion',
    Release: 'release',
    Review: 'review',
} as const;
export type PlanPhase = (typeof PlanPhase)[keyof typeof PlanPhase];

export const PLAN_PHASES: readonly PlanPhase[] = Object.values(PlanPhase);

export function isPlanPhase(raw: string): raw is PlanPhase {
    return (PLAN_PHASES as readonly string[]).includes(raw);
}
