import { InvalidLibraryRoot } from './InvalidLibraryRoot';

export class NotADirectory extends InvalidLibraryRoot {
    constructor(name: string) {
        super('library.not_a_directory', { name });
    }
}
