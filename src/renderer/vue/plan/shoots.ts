export const SHOOT_KEYS = ['photo_shoot', 'video_shoot', 'post_release_shoot'] as const;

export type ShootKey = (typeof SHOOT_KEYS)[number];

export function isShootKey(key: string): key is ShootKey {
    return (SHOOT_KEYS as readonly string[]).includes(key);
}
