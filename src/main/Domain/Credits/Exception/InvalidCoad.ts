import { InvalidContributor } from './InvalidContributor';

export class InvalidCoad extends InvalidContributor {
    constructor(coad: string) {
        super('contributor.invalid_coad', { coad });
    }
}
