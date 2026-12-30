import type { Id } from '../../../Shared/Domain/Id';

export interface RenameLibraryRoot {
    readonly id: Id<'LibraryRoot'>;
    readonly name: string;
}
