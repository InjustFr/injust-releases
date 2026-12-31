import type { Id } from '../../Shared/Domain/Id';

export interface TrackSong {
    id(): Id<'Song'>;
    title(): string;
}
