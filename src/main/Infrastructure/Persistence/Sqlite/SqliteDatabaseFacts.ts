import { statSync } from 'node:fs';
import type { DatabaseFacts } from '../../../Application/Data/DatabaseFacts';
import { Migrator } from './Migrator';
import type { SqliteDatabase } from './SqliteDatabase';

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
