import type { Id } from '../../../Shared/Domain/Id';

export interface MoveLibraryRoot {
    readonly id: Id<'LibraryRoot'>;
    readonly path: string;
}
