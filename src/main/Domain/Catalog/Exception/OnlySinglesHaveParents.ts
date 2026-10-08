import { DomainException } from '../../Shared/Exception/DomainException';

export class OnlySinglesHaveParents extends DomainException {
    constructor() {
        super('release.only_singles_have_parents');
    }
}
