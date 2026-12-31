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
