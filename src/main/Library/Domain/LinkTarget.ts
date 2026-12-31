export const LinkTargetType = {
    Song: 'song',
    Stage: 'stage',
    Release: 'release',
    PlanStep: 'plan_step',
    Shoot: 'shoot',
} as const;
export type LinkTargetType = (typeof LinkTargetType)[keyof typeof LinkTargetType];

export interface LinkTarget {
    readonly type: LinkTargetType;
    readonly id: string;
}

export const LINK_TARGET_TYPES: readonly LinkTargetType[] = Object.values(LinkTargetType);
