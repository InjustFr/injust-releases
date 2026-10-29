export interface Shell {
    open(path: string): Promise<string>;
    reveal(path: string): void;
    quickLook(path: string): void;
    openUrl(url: string): Promise<void>;
}

export const OPENABLE_URL = /^(https:|obsidian:)/;
