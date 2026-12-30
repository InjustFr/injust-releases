export const PostOrigin = {
    Rhythm: 'rhythm',
    Week: 'week',
    Step: 'step',
    Episode: 'episode',
    Added: 'added',
} as const;
export type PostOrigin = (typeof PostOrigin)[keyof typeof PostOrigin];
