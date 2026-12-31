import type { Id } from '../../Shared/Domain/Id';

export interface FinalMasters {
    of(songId: Id<'Song'>): Id<'FileLink'> | null;
}
