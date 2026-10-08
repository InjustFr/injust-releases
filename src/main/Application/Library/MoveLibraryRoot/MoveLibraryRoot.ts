import type { Id } from '../../../Domain/Shared/Id';

export interface MoveLibraryRoot {
    readonly id: Id<'LibraryRoot'>;
    readonly path: string;
}
