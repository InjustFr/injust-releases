import { InvalidRelease } from './InvalidRelease';

export class SingleParentMustBeEpOrAlbum extends InvalidRelease {
    constructor(parent: string) {
        super('release.parent_not_ep_or_album', { parent });
    }
}
