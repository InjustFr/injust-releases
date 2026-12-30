import type { Id } from '../../../Shared/Domain/Id';

export interface AddNewSongToRelease {
    readonly releaseId: Id<'Release'>;
    readonly title: string;
}
