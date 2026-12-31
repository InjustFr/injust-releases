import { InvalidContributor } from './InvalidContributor';

export class ContributorCredited extends InvalidContributor {
    constructor(name: string, songs: number) {
        super('contributor.credited', { name, songs });
    }
}
