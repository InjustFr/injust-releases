export const OpenPurpose = {
    LinkFiles: 'link-files',
    LogicProject: 'logic-project',
    Folder: 'folder',
    Relink: 'relink',
    LibraryRoot: 'library-root',
    ImportFolder: 'import-folder',
    StatsFiles: 'stats-files',
    FootageFolder: 'footage-folder',
    BackupFolder: 'backup-folder',
    RestoreFromExport: 'restore-from-export',
} as const;
export type OpenPurpose = (typeof OpenPurpose)[keyof typeof OpenPurpose];

export const READ_PURPOSES = [
    OpenPurpose.LinkFiles,
    OpenPurpose.LogicProject,
    OpenPurpose.Folder,
    OpenPurpose.Relink,
    OpenPurpose.LibraryRoot,
    OpenPurpose.ImportFolder,
    OpenPurpose.StatsFiles,
    OpenPurpose.FootageFolder,
] as const;

export const SavePurpose = {
    ExportData: 'export-data',
    SavePlugin: 'save-sp-plugin',
    SaveReleaseSheet: 'save-release-sheet',
} as const;
export type SavePurpose = (typeof SavePurpose)[keyof typeof SavePurpose];

export interface Dialogs {
    openPaths(purpose: OpenPurpose): Promise<string[] | null>;
    savePath(purpose: SavePurpose, defaultName: string): Promise<string | null>;
}
