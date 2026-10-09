export interface BackupStore {
    writable(folder: string): boolean;
    write(folder: string, name: string, json: string): string;
    writeFile(path: string, contents: string | Uint8Array): string;
    prune(folder: string, kept: number): number;
}
