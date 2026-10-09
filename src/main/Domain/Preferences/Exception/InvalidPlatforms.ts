import { InvalidPreferences } from './InvalidPreferences';

export class InvalidPlatforms extends InvalidPreferences {
    constructor() {
        super('preferences.invalid_platforms');
    }
}
