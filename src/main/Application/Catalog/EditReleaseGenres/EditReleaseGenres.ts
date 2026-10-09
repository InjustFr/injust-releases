import type { Id } from '../../../Domain/Shared/Id';

export interface EditReleaseGenres {
    readonly releaseId: Id<'Release'>;
    readonly genre: string | null;
    readonly subgenre: string | null;
}
