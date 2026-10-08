import { InvalidPlan } from './InvalidPlan';

export class TemplateStepNotDeletable extends InvalidPlan {
    constructor() {
        super('step.template_not_deletable');
    }
}
