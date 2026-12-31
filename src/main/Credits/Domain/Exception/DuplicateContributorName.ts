import { InvalidContributor } from './InvalidContributor';

export class DuplicateContributorName extends InvalidContributor {
    constructor(name: string) {
        super('contributor.duplicate_name', { name });
    }
}
