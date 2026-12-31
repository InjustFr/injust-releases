import type { FinalMasters } from '../../Library/Application/FinalMasters';
import type { Id } from '../../Shared/Domain/Id';
import type { SongRepository } from '../Domain/SongRepository';

export class SongFinalMasters implements FinalMasters {
    constructor(private readonly songs: SongRepository) {}

    of(songId: Id<'Song'>): Id<'FileLink'> | null {
        return this.songs.get(songId).finalMasterLinkId();
    }
}
