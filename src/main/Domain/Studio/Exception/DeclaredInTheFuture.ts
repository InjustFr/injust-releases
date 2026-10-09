import { InvalidSong } from './InvalidSong';

export class DeclaredInTheFuture extends InvalidSong {
    constructor(day: string) {
        super('song.declared_in_future', { day });
    }
}
