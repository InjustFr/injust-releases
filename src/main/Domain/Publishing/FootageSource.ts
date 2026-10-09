export const FootageSource = {
    VideoShoot: 'video_shoot',
    PostReleaseShoot: 'post_release_shoot',
    Studio: 'studio',
    Screen: 'screen',
    Photo: 'photo',
    Art: 'art',
    Day: 'day',
} as const;
export type FootageSource = (typeof FootageSource)[keyof typeof FootageSource];

export const FOOTAGE_SOURCES: readonly FootageSource[] = Object.values(FootageSource);

export type ShootSource = typeof FootageSource.VideoShoot | typeof FootageSource.PostReleaseShoot;

export const isShootSource = (source: FootageSource): source is ShootSource =>
    source === FootageSource.VideoShoot || source === FootageSource.PostReleaseShoot;
