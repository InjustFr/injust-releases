import { DatabaseDamaged } from './Infrastructure/Persistence/Sqlite/Exception/DatabaseDamaged';
import { DatabaseFromNewerApp } from './Infrastructure/Persistence/Sqlite/Exception/DatabaseFromNewerApp';
import { MigrationBrokeIntegrity } from './Infrastructure/Persistence/Sqlite/Exception/MigrationBrokeIntegrity';
import type { StartupFailure } from './Presentation/Window/StartupDialog';

export function startupFailureOf(error: unknown): StartupFailure {
    if (error instanceof DatabaseFromNewerApp) {
        return 'newer';
    }
    if (error instanceof DatabaseDamaged || error instanceof MigrationBrokeIntegrity) {
        return 'damaged';
    }
    return 'failed';
}
