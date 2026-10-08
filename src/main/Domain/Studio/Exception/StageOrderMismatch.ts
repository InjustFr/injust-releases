import { DomainException } from '../../Shared/Exception/DomainException';

export class StageOrderMismatch extends DomainException {
    constructor() {
        super('stage.order_mismatch');
    }
}
