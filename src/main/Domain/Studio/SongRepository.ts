import type { Id } from '../Shared/Id';
import type { Isrc } from './Isrc';
import type { Song } from './Song';

export interface SongRepository {
    add(song: Song): void;
    save(song: Song): void;
    remove(song: Song): void;
    get(id: Id<'Song'>): Song;
    getByStage(stageId: Id<'Stage'>): Song;
    getMany(ids: readonly Id<'Song'>[]): Song[];
    all(): Song[];
    byIsrc(isrc: Isrc): Song | null;
}
