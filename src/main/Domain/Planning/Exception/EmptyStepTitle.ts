import { DomainException } from '../../Shared/Exception/DomainException';

export class EmptyStepTitle extends DomainException {
    constructor() {
        super('step.empty_title');
    }
}
