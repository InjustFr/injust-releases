export interface TaskFeedStore {
    write(json: string): void;
    path(): string;
}
