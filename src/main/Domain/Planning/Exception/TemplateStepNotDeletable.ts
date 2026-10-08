import { DomainException } from '../../Shared/Exception/DomainException';

export class TemplateStepNotDeletable extends DomainException {
    constructor() {
        super('step.template_not_deletable');
    }
}
