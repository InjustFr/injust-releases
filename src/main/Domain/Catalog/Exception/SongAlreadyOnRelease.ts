import { DomainException } from '../../Shared/Exception/DomainException';

export class SongAlreadyOnRelease extends DomainException {
    constructor(song: string) {
        super('track.already_on_release', { song });
    }
}
