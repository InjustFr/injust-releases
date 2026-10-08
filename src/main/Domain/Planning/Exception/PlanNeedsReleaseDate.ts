import { DomainException } from '../../Shared/Exception/DomainException';

export class PlanNeedsReleaseDate extends DomainException {
    constructor() {
        super('step.needs_release_date');
    }
}
