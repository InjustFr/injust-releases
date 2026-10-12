export interface TaskFeedStore {
    write(json: string): Promise<void>;
    path(): string;
}
