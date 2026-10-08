import { DomainException } from '../../Shared/Exception/DomainException';

export class EmptyStageTitle extends DomainException {
    constructor() {
        super('stage.empty_title');
    }
}
