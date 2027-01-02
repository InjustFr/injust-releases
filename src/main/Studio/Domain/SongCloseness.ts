export const SongCloseness = {
    Rough: 'rough',
    GettingThere: 'getting_there',
    NearlyThere: 'nearly_there',
} as const;
export type SongCloseness = (typeof SongCloseness)[keyof typeof SongCloseness];

export const SONG_CLOSENESSES = Object.values(SongCloseness);
