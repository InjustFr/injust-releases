export const ReleaseType = {
    Single: 'single',
    Ep: 'ep',
    Album: 'album',
} as const;
export type ReleaseType = (typeof ReleaseType)[keyof typeof ReleaseType];

export const RELEASE_TYPES: readonly ReleaseType[] = Object.values(ReleaseType);

export const ReleaseTypes = {
    canHaveSingles(type: ReleaseType): boolean {
        return type === ReleaseType.Ep || type === ReleaseType.Album;
    },
};
