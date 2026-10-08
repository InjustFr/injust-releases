import { InvalidFileLink } from './InvalidFileLink';

export class CannotOpenFile extends InvalidFileLink {
    constructor(name: string) {
        super('file.cannot_open', { name });
    }
}
