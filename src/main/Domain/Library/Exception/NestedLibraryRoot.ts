import { InvalidLibraryRoot } from './InvalidLibraryRoot';

export class NestedLibraryRoot extends InvalidLibraryRoot {
    constructor(other: string) {
        super('library.nested_root', { other });
    }
}
