import { InvalidPreferences } from './InvalidPreferences';

export class BackupNotConfigured extends InvalidPreferences {
    constructor() {
        super('data.backup_not_configured');
    }
}
