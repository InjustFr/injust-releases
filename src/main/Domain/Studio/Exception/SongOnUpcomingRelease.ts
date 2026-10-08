import { InvalidSong } from './InvalidSong';

export class SongOnUpcomingRelease extends InvalidSong {
    constructor(release: string) {
        super('song.on_upcoming_release', { release });
    }
}
