export interface DialogFolderStore {
    load(): Record<string, string>;
    save(folders: Readonly<Record<string, string>>): void;
}
