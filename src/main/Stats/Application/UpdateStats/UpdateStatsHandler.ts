import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';

export class UpdateStatsHandler {
    constructor(private readonly refresh: RefreshStatsHandler) {}

    async handle(): Promise<null> {
        await this.refresh.updateAll();
        return null;
    }
}
