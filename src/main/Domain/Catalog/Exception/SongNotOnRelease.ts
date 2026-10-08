import { DomainException } from '../../Shared/Exception/DomainException';

export class SongNotOnRelease extends DomainException {
    constructor(song: string) {
        super('track.not_on_release', { song });
    }
}
