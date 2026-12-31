import { InvalidSongCredits } from './InvalidSongCredits';

export class WriterWithoutRole extends InvalidSongCredits {
    constructor(name: string) {
        super('credits.writer_without_role', { name });
    }
}
