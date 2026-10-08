import { InvalidPreferences } from './InvalidPreferences';

export class BackupFolderUnavailable extends InvalidPreferences {
    constructor(folder: string) {
        super('data.backup_folder_unavailable', { folder });
    }
}
