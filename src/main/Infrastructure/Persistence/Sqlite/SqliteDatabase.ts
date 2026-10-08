import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { DatabaseDamaged } from './Exception/DatabaseDamaged';

export type SqlParams = Record<string, SQLInputValue>;

export class SqliteDatabase {
    private readonly statements = new Map<string, StatementSync>();

    private constructor(
        private readonly connection: DatabaseSync,
        readonly path: string,
    ) {}

    static open(path: string): SqliteDatabase {
        if (path !== ':memory:') {
            mkdirSync(dirname(path), { recursive: true });
        }
        const database = new SqliteDatabase(new DatabaseSync(path), path);
        try {
            database.exec('PRAGMA journal_mode = WAL');
            database.exec('PRAGMA synchronous = NORMAL');
            database.exec('PRAGMA foreign_keys = ON');
            database.exec('PRAGMA busy_timeout = 5000');
            const report = database.all<{ quick_check: string }>('PRAGMA quick_check').map((row) => row.quick_check);
            if (report.length !== 1 || report[0] !== 'ok') {
                throw new DatabaseDamaged(report);
            }
        } catch (error) {
            database.close();
            if (error instanceof DatabaseDamaged) {
                throw error;
            }
            throw new DatabaseDamaged([error instanceof Error ? error.message : String(error)]);
        }
        return database;
    }

    run(sql: string, params: SqlParams = {}): number {
        return Number(this.statement(sql).run(params).changes);
    }

    get<T>(sql: string, params: SqlParams = {}): T | undefined {
        return this.statement(sql).get(params) as T | undefined;
    }

    all<T>(sql: string, params: SqlParams = {}): T[] {
        return this.statement(sql).all(params) as T[];
    }

    exec(sql: string): void {
        this.connection.exec(sql);
    }

    once(sql: string, params: SqlParams = {}): void {
        this.connection.prepare(sql).run(params);
    }

    isTransaction(): boolean {
        return this.connection.isTransaction;
    }

    checkpoint(): void {
        this.connection.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    }

    close(): void {
        this.statements.clear();
        if (this.connection.isOpen) {
            this.connection.close();
        }
    }

    private statement(sql: string): StatementSync {
        let statement = this.statements.get(sql);
        if (statement === undefined) {
            statement = this.connection.prepare(sql);
            this.statements.set(sql, statement);
        }
        return statement;
    }
}
