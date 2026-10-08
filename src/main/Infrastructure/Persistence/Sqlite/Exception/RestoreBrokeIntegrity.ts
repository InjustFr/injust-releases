export class RestoreBrokeIntegrity extends Error {
    constructor(readonly report: readonly unknown[]) {
        super(`The restored database failed its checks: ${JSON.stringify(report.slice(0, 5))}`);
        this.name = 'RestoreBrokeIntegrity';
    }
}
