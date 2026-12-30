import type { Id } from '../../Shared/Domain/Id';
import type { Plan } from './Plan';

export interface PlanRepository {
    save(plan: Plan): void;
    of(releaseId: Id<'Release'>): Plan;
    getByStep(stepId: Id<'PlanStep'>): Plan;
    all(): Plan[];
}
