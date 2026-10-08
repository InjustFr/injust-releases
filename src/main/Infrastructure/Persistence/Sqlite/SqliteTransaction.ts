import type { Transaction } from '../../../Application/Transaction';
import type { SqliteDatabase } from './SqliteDatabase';

export class SqliteTransaction implements Transaction {
    private depth = 0;

    constructor(private readonly database: SqliteDatabase) {}

    run<T>(work: () => T): T {
        if (this.depth > 0) {
            this.depth += 1;
            try {
                return this.synchronous(work());
            } finally {
                this.depth -= 1;
            }
        }
        this.database.exec('BEGIN IMMEDIATE');
        this.depth = 1;
        try {
            const result = this.synchronous(work());
            this.database.exec('COMMIT');
            return result;
        } catch (error) {
            this.database.exec('ROLLBACK');
            throw error;
        } finally {
            this.depth = 0;
        }
    }

    private synchronous<T>(result: T): T {
        if (result instanceof Promise) {
            throw new TypeError('Transaction work must be synchronous.');
        }
        return result;
    }
}
