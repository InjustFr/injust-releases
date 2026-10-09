export const PostOrigin = {
    Rhythm: 'rhythm',
    Week: 'week',
    Step: 'step',
    Added: 'added',
} as const;
export type PostOrigin = (typeof PostOrigin)[keyof typeof PostOrigin];
