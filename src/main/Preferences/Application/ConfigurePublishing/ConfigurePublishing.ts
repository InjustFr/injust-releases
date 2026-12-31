export interface ConfigurePublishing {
    readonly everyDays: number;
    readonly dayBefore: number;
    readonly releaseDay: number;
    readonly dayAfter: number;
    readonly platforms: readonly string[];
    readonly shootBatch: number;
}
