import type { Preferences } from './Preferences';

export interface PreferencesRepository {
    get(): Preferences;
    save(preferences: Preferences): void;
}
