import type { Instant } from '../../Domain/Shared/Instant';

export interface PathFacts {
    readonly isDirectory: boolean;
    readonly sizeBytes: number;
    readonly modifiedAt: Instant;
}

export interface DirectoryEntry {
    readonly name: string;
    readonly isDirectory: boolean;
}

export interface FileSystem {
    canonical(path: string): Promise<string | null>;
    stat(path: string): Promise<PathFacts | null>;
    list(directory: string): Promise<DirectoryEntry[] | null>;
}
