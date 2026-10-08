import type { Id } from '../../../Domain/Shared/Id';

export interface AddNewSongToRelease {
    readonly releaseId: Id<'Release'>;
    readonly title: string;
}
