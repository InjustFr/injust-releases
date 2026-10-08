import type { Id } from '../../../Domain/Shared/Id';

export interface RenameLibraryRoot {
    readonly id: Id<'LibraryRoot'>;
    readonly name: string;
}
