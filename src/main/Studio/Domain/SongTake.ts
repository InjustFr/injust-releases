export const SongTake = {
    Like: 'like',
    Unsure: 'unsure',
    Dislike: 'dislike',
} as const;
export type SongTake = (typeof SongTake)[keyof typeof SongTake];

export const SONG_TAKES = Object.values(SongTake);
