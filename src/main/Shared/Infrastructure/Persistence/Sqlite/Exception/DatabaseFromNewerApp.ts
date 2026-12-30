export class DatabaseFromNewerApp extends Error {
    constructor(
        readonly databaseVersion: number,
        readonly latestVersion: number,
    ) {
        super(`The database is at schema ${String(databaseVersion)}, this app knows up to ${String(latestVersion)}.`);
        this.name = 'DatabaseFromNewerApp';
    }
}
