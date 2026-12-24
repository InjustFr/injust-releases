export interface MossyDewLink {
    readonly item: string;
    readonly taskId: string;
    readonly revision: string | null;
    readonly done: boolean;
    readonly deleting: boolean;
}

export interface MossyDewLinkRepository {
    all(): MossyDewLink[];
    byItem(item: string): MossyDewLink | null;
    byTask(taskId: string): MossyDewLink | null;
    save(link: MossyDewLink): void;
    remove(item: string): void;
    clear(): void;
}
