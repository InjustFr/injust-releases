import type { Platform, PublishingSettingsView } from '../../../contract/views';
import { EVERY_DAYS_MAX, EVERY_DAYS_MIN, PLATFORMS, WEEK_POSTS_MAX, WEEK_POSTS_MIN } from './settings';

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index);

export const EVERY_DAYS_CHOICES = range(EVERY_DAYS_MIN, EVERY_DAYS_MAX);
export const WEEK_POSTS_CHOICES = range(WEEK_POSTS_MIN, WEEK_POSTS_MAX);

export function togglePlatform(platforms: readonly Platform[], platform: Platform, on: boolean): Platform[] {
    if (on) {
        return platforms.includes(platform) ? [...platforms] : [...platforms, platform];
    }
    const kept = platforms.filter((candidate) => candidate !== platform);
    return kept.length === 0 ? [...platforms] : kept;
}

export function postFirstOn(platforms: readonly Platform[], first: Platform): Platform[] {
    return platforms.includes(first) ? [first, ...platforms.filter((candidate) => candidate !== first)] : [...platforms];
}

export function lastTicked(platforms: readonly Platform[], platform: Platform): boolean {
    return platforms.length === 1 && platforms[0] === platform;
}

export function withChange<K extends keyof PublishingSettingsView>(
    settings: PublishingSettingsView,
    key: K,
    value: PublishingSettingsView[K],
): PublishingSettingsView {
    return { ...settings, [key]: value };
}

export { PLATFORMS };
