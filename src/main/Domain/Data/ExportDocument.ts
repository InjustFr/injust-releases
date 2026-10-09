import { ExportFromNewerVersion } from './Exception/ExportFromNewerVersion';
import { NotAnExport } from './Exception/NotAnExport';

export const EXPORT_FORMAT = 'injust-releases';

export type ExportValue = string | number | null;
export type ExportRow = Readonly<Record<string, ExportValue>>;
export type ExportTables = Readonly<Record<string, readonly ExportRow[]>>;

export interface ExportShape {
    readonly latestSchemaVersion: number;
    tablesAt(version: number): readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const isValue = (value: unknown): value is ExportValue =>
    value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));

function rowsOf(value: unknown, name: string): ExportRow[] {
    if (!Array.isArray(value)) {
        throw new NotAnExport(name);
    }
    return value.map((row: unknown) => {
        if (!isRecord(row) || !Object.values(row).every(isValue)) {
            throw new NotAnExport(name);
        }
        return { ...row } as ExportRow;
    });
}

export class ExportDocument {
    private constructor(
        private readonly version: number,
        private readonly rows: ExportTables,
        readonly appVersion: string | null,
        readonly exportedAt: string | null,
    ) {}

    static of(raw: unknown, shape: ExportShape, name: string): ExportDocument {
        if (!isRecord(raw) || raw['format'] !== EXPORT_FORMAT || !isRecord(raw['tables'])) {
            throw new NotAnExport(name);
        }
        const version = raw['schemaVersion'];
        if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
            throw new NotAnExport(name);
        }
        if (version > shape.latestSchemaVersion) {
            throw new ExportFromNewerVersion(version);
        }
        const given = raw['tables'];
        const names = Object.keys(given);
        const expected = shape.tablesAt(version);
        if (names.length !== expected.length || expected.some((table) => !names.includes(table))) {
            throw new NotAnExport(name);
        }
        const tables: Record<string, ExportRow[]> = {};
        for (const table of expected) {
            tables[table] = rowsOf(given[table], name);
        }
        const appVersion = typeof raw['appVersion'] === 'string' ? raw['appVersion'] : null;
        const exportedAt = typeof raw['exportedAt'] === 'string' ? raw['exportedAt'] : null;
        return new ExportDocument(version, tables, appVersion, exportedAt);
    }

    schemaVersion(): number {
        return this.version;
    }

    tables(): ExportTables {
        return this.rows;
    }

    rowCount(): number {
        return Object.values(this.rows).reduce((sum, rows) => sum + rows.length, 0);
    }
}
