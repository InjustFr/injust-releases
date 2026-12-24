import type { Instant } from '../../Domain/Shared/Instant';

export interface MossyDewTask {
    readonly id: string;
    readonly done: boolean;
    readonly completedAt: Instant | null;
    readonly updatedAt: Instant;
    readonly externalId: string | null;
    readonly externalRevision: string | null;
}

export interface MossyDewDeletion {
    readonly id: string;
    readonly deletedAt: Instant;
    readonly completedAt: Instant | null;
}

export interface MossyDewChanges {
    readonly changed: readonly MossyDewTask[];
    readonly deleted: readonly MossyDewDeletion[];
    readonly cursor: string;
}

export interface MossyDewContent {
    readonly title: string;
    readonly notes: string;
    readonly dueOn: string | null;
    readonly externalRevision: string;
}

export type MossyDewOperation =
    | (MossyDewContent & { readonly op: 'create'; readonly projectId: string; readonly externalId: string })
    | (MossyDewContent & { readonly op: 'edit'; readonly id: string })
    | { readonly op: 'complete' | 'reopen' | 'delete'; readonly id: string };

export interface MossyDewResult {
    readonly status: number;
    readonly task: MossyDewTask | null;
}

export interface MossyDewApi {
    changes(since: string | null): Promise<MossyDewChanges>;
    createProject(name: string, color: string): Promise<string>;
    batch(operations: readonly MossyDewOperation[]): Promise<MossyDewResult[]>;
}
