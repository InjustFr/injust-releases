import type { DataDump, Dump } from '../../Application/Data/DataDump';
import { EXPORT_FORMAT } from '../../Domain/Data/ExportDocument';
import type { Instant } from '../../Domain/Shared/Instant';
import { EXPORT_TABLES, ExportTables } from '../Persistence/Sqlite/ExportTables';
import { Migrator } from '../Persistence/Sqlite/Migrator';
import type { SqliteDatabase } from '../Persistence/Sqlite/SqliteDatabase';

export class SqliteDataDump implements DataDump {
    constructor(private readonly database: SqliteDatabase) {}

    export(appVersion: string, now: Instant): Dump {
        const tables: Record<string, Record<string, unknown>[]> = {};
        let rows = 0;
        for (const table of EXPORT_TABLES) {
            tables[table] = ExportTables.rows(this.database, table);
            rows += tables[table].length;
        }
        const document = {
            format: EXPORT_FORMAT,
            schemaVersion: Migrator.currentVersion(this.database),
            appVersion,
            exportedAt: now.toString(),
            tables,
        };
        return { json: `${JSON.stringify(document, null, 2)}\n`, rows };
    }
}
