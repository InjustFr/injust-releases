export type MossyDewPending = 'complete' | 'reopen' | 'delete';

export interface MossyDewLink {
    readonly item: string;
    readonly taskId: string;
    readonly revision: string | null;
    readonly done: boolean;
    readonly pending: MossyDewPending | null;
}

export interface MossyDewLinkRepository {
    all(): MossyDewLink[];
    byItem(item: string): MossyDewLink | null;
    byTask(taskId: string): MossyDewLink | null;
    save(link: MossyDewLink): void;
    remove(item: string): void;
    clear(): void;
}
