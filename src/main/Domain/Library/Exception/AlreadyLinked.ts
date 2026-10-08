import { InvalidFileLink } from './InvalidFileLink';

export class AlreadyLinked extends InvalidFileLink {
    constructor(name: string) {
        super('file.already_linked', { name });
    }
}
