import { DomainException } from '../../Shared/Exception/DomainException';

export class GatedStepIsAutomatic extends DomainException {
    constructor() {
        super('step.gated_automatic');
    }
}
