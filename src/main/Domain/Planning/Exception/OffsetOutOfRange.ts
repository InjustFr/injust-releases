import { DomainException } from '../../Shared/Exception/DomainException';

export class OffsetOutOfRange extends DomainException {
    constructor(min: number, max: number) {
        super('step.offset_out_of_range', { min, max });
    }
}
