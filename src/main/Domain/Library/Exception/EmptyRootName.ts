import { InvalidLibraryRoot } from './InvalidLibraryRoot';

export class EmptyRootName extends InvalidLibraryRoot {
    constructor() {
        super('library.empty_name');
    }
}
