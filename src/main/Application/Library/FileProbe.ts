import type { Instant } from '../../Domain/Shared/Instant';

export interface ProbeFacts {
    readonly exists: boolean;
    readonly isDirectory: boolean;
    readonly sizeBytes: number | null;
    readonly modifiedAt: Instant | null;
}

export interface FileProbe {
    facts(path: string): Promise<ProbeFacts>;
    inVault(path: string): Promise<boolean>;
    clear(): void;
}
