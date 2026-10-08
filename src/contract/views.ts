import type { ErrorView } from './envelope';

export type DayString = string;
export type InstantString = string;
export type Language = 'en' | 'fr';
export type Appearance = 'system' | 'light' | 'dark';

export interface CreatedView {
    id: string;
}

export interface DialogResultView {
    canceled: boolean;
    paths: string[];
}

export interface CanceledView {
    canceled: true;
}

export type BootNoticeView = { type: 'restored'; rows: number; snapshot: string } | { type: 'restore_failed'; error: ErrorView };

export interface SessionView {
    language: Language;
    languageSetting: Language | null;
    appearance: Appearance;
    onboarded: boolean;
    appVersion: string;
    bootNotice: BootNoticeView | null;
}

export interface SettingsView extends SessionView {
    systemLanguage: Language;
    backup: {
        enabled: boolean;
        folder: string | null;
        displayFolder: string | null;
        lastBackupAt: InstantString | null;
        lastError: string | null;
        nextFileName: string;
    };
    database: { path: string; displayPath: string; sizeBytes: number; schemaVersion: number };
    versions: { app: string; electron: string; chrome: string; node: string; sqlite: string };
    dataFolder: string;
}
