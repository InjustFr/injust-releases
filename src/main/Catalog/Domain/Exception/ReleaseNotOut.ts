import { InvalidRelease } from './InvalidRelease';

export class ReleaseNotOut extends InvalidRelease {
    constructor(title: string) {
        super('release.not_out', { title });
    }
}
