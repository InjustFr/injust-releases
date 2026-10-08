import { InvalidFileLink } from './InvalidFileLink';

export class InvalidVersion extends InvalidFileLink {
    constructor() {
        super('file.invalid_version');
    }
}
