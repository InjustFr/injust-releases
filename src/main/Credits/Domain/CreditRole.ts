export const CreditRole = {
    Producer: 'producer',
    Performer: 'performer',
    Featured: 'featured',
    MixingEngineer: 'mixing_engineer',
    MasteringEngineer: 'mastering_engineer',
} as const;
export type CreditRole = (typeof CreditRole)[keyof typeof CreditRole];

export const CREDIT_ROLES: readonly CreditRole[] = Object.values(CreditRole);
