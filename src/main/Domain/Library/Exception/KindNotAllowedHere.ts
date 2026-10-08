import { InvalidFileLink } from './InvalidFileLink';

export class KindNotAllowedHere extends InvalidFileLink {
    constructor(kind: string, target: string) {
        super('file.kind_not_allowed', { kind, target });
    }
}
