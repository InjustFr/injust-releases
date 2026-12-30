import type { Id } from '../../Shared/Domain/Id';
import type { Isrc } from './Isrc';
import type { Iswc } from './Iswc';
import type { Song } from './Song';

export interface SongRepository {
    add(song: Song): void;
    save(song: Song): void;
    remove(song: Song): void;
    get(id: Id<'Song'>): Song;
    getByStage(stageId: Id<'Stage'>): Song;
    all(): Song[];
    byIsrc(isrc: Isrc): Song | null;
    byIswc(iswc: Iswc): Song | null;
}
