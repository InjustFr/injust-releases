import { InvalidFileLink } from './InvalidFileLink';

export class NotAPlayableFile extends InvalidFileLink {
    constructor(name: string) {
        super('file.not_playable', { name });
    }
}
