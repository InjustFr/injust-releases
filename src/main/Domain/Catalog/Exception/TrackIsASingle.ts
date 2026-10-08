import { DomainException } from '../../Shared/Exception/DomainException';

export class TrackIsASingle extends DomainException {
    constructor(song: string, single: string) {
        super('track.is_a_single', { song, single });
    }
}
