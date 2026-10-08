import { DomainException } from '../../Shared/Exception/DomainException';

export class SongAlreadyASingle extends DomainException {
    constructor(song: string) {
        super('release.song_already_single', { song });
    }
}
