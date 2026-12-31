export class MigrationBrokeIntegrity extends Error {
    constructor(readonly violations: readonly Record<string, unknown>[]) {
        super(`Foreign key check failed after migrating: ${JSON.stringify(violations.slice(0, 5))}`);
        this.name = 'MigrationBrokeIntegrity';
    }
}
