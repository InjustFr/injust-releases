import { statSync } from 'node:fs';
import type { DatabaseFacts } from '../../../Application/DatabaseFacts';
import { Migrator } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Migrator';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

export class SqliteDatabaseFacts implements DatabaseFacts {
    constructor(private readonly database: SqliteDatabase) {}

    path(): string {
        return this.database.path;
    }

    sizeBytes(): number {
        try {
            return statSync(this.database.path).size;
        } catch {
            return 0;
        }
    }

    schemaVersion(): number {
        return Migrator.currentVersion(this.database);
    }
}
