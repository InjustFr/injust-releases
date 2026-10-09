import { InvalidContributor } from './InvalidContributor';

export class ShortLegalName extends InvalidContributor {
    constructor(name: string) {
        super('contributor.short_legal_name', { name });
    }
}
