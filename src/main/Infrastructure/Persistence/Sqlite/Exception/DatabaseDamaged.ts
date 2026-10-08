export class DatabaseDamaged extends Error {
    constructor(readonly report: readonly string[]) {
        super(`The database failed its integrity check: ${report.slice(0, 5).join('; ')}`);
        this.name = 'DatabaseDamaged';
    }
}
