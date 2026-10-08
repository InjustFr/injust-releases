import { InvalidFileLink } from './InvalidFileLink';

export class PathNotFound extends InvalidFileLink {
    constructor(name: string) {
        super('file.not_found_on_disk', { name });
    }
}
