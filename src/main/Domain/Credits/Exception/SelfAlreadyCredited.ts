import { InvalidContributor } from './InvalidContributor';

export class SelfAlreadyCredited extends InvalidContributor {
    constructor(name: string) {
        super('contributor.self_taken', { name });
    }
}
