export interface PreferencesRow {
    language: string | null;
    appearance: string;
    backup_enabled: number;
    backup_folder: string | null;
    last_backup_at: string | null;
    last_backup_error: string | null;
    onboarded_at: string | null;
}
