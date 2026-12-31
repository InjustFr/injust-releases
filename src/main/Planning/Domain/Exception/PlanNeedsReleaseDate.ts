import { InvalidPlan } from './InvalidPlan';

export class PlanNeedsReleaseDate extends InvalidPlan {
    constructor() {
        super('step.needs_release_date');
    }
}
