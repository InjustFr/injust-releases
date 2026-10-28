export const VideoProgress = {
    Unshot: 'unshot',
    Shot: 'shot',
    Cut: 'cut',
} as const;
export type VideoProgress = (typeof VideoProgress)[keyof typeof VideoProgress];

export const VIDEO_PROGRESSES: readonly VideoProgress[] = Object.values(VideoProgress);
