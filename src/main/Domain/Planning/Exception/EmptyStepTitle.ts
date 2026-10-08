import { InvalidPlan } from './InvalidPlan';

export class EmptyStepTitle extends InvalidPlan {
    constructor() {
        super('step.empty_title');
    }
}
