export const StageLock = {
    LyricsBeforeMelody: 'lyrics_before_melody',
    LyricsDoneBeforeMelody: 'lyrics_done_before_melody',
} as const;
export type StageLock = (typeof StageLock)[keyof typeof StageLock];
