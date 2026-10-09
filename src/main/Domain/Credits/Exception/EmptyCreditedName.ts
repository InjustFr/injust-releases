import { InvalidContributor } from './InvalidContributor';

export class EmptyCreditedName extends InvalidContributor {
    constructor() {
        super('contributor.empty_name');
    }
}
