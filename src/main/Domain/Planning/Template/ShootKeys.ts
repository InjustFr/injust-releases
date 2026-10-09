import { StepKey } from './StepKey';

export const SHOOT_KEYS: readonly StepKey[] = [StepKey.PhotoShoot, StepKey.VideoShoot, StepKey.PostReleaseShoot];

export const isShootKey = (key: StepKey | null): boolean => key !== null && SHOOT_KEYS.includes(key);
