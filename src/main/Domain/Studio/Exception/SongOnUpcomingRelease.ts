import { DomainException } from '../../Shared/Exception/DomainException';

export class SongOnUpcomingRelease extends DomainException {
    constructor(release: string) {
        super('song.on_upcoming_release', { release });
    }
}
