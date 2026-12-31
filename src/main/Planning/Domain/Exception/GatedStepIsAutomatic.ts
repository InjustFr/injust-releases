import { InvalidPlan } from './InvalidPlan';

export class GatedStepIsAutomatic extends InvalidPlan {
    constructor() {
        super('step.gated_automatic');
    }
}
