import type { Id } from '../../../Shared/Domain/Id';

export interface EditReleaseGenres {
    readonly releaseId: Id<'Release'>;
    readonly genre: string | null;
    readonly subgenre: string | null;
}
