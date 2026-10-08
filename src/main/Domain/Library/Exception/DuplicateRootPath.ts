import { InvalidLibraryRoot } from './InvalidLibraryRoot';

export class DuplicateRootPath extends InvalidLibraryRoot {
    constructor(path: string) {
        super('library.duplicate_path', { path });
    }
}
