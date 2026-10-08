import { InvalidLibraryRoot } from './InvalidLibraryRoot';

export class DuplicateRootName extends InvalidLibraryRoot {
    constructor(name: string) {
        super('library.duplicate_name', { name });
    }
}
