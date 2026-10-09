import { InvalidContributor } from './InvalidContributor';

export class InvalidIpi extends InvalidContributor {
    constructor(ipi: string) {
        super('contributor.invalid_ipi', { ipi });
    }
}
