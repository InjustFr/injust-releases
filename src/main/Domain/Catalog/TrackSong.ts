import type { Id } from '../Shared/Id';

export interface TrackSong {
    id(): Id<'Song'>;
    title(): string;
}
