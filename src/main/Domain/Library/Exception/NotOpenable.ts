import { InvalidFileLink } from './InvalidFileLink';

export class NotOpenable extends InvalidFileLink {
    constructor(name: string) {
        super('file.not_openable', { name });
    }
}
