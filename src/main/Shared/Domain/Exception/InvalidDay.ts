import { DomainException } from './DomainException';

export class InvalidDay extends DomainException {
    constructor(day: string) {
        super('shared.invalid_day', { day });
    }
}
