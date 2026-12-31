import type { Id } from '../../../Shared/Domain/Id';

export interface EditSong {
    readonly id: Id<'Song'>;
    readonly title: string;
    readonly bpm: number | null;
    readonly key: string | null;
    readonly tuning: string | null;
    readonly durationSeconds: number | null;
    readonly isrc: string | null;
    readonly notes: string | null;
}
