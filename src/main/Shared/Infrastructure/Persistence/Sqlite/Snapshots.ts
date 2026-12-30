import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Clock } from '../../../Application/Clock';
import type { SqliteDatabase } from './SqliteDatabase';

export const SNAPSHOTS_KEPT = 5;

const STAMPED = /-(\d{8}T\d{6})(?:-(\d+))?\.sqlite$/;

export class Snapshots {
    constructor(
        private readonly folder: string,
        private readonly clock: Clock,
        private readonly kept: number = SNAPSHOTS_KEPT,
    ) {}

    take(database: SqliteDatabase, kind: string, label: string | null = null): string {
        mkdirSync(this.folder, { recursive: true });
        const stamp = this.clock.now().toString().replace(/[-:]/g, '').slice(0, 15);
        const base = [kind, label, stamp].filter((part) => part !== null).join('-');
        let path = join(this.folder, `${base}.sqlite`);
        for (let attempt = 2; existsSync(path); attempt += 1) {
            path = join(this.folder, `${base}-${String(attempt)}.sqlite`);
        }
        database.once('VACUUM INTO :path', { path });
        this.prune(kind);
        return path;
    }

    list(kind: string): string[] {
        if (!existsSync(this.folder)) {
            return [];
        }
        return readdirSync(this.folder)
            .filter((name) => name.startsWith(`${kind}-`) && STAMPED.test(name))
            .sort((left, right) => Snapshots.order(right) - Snapshots.order(left) || right.localeCompare(left))
            .map((name) => join(this.folder, name));
    }

    private prune(kind: string): void {
        this.list(kind)
            .slice(this.kept)
            .forEach((path) => {
                unlinkSync(path);
            });
    }

    private static order(name: string): number {
        const match = STAMPED.exec(name);
        if (match === null) {
            return 0;
        }
        const [, stamp = '', attempt = '1'] = match;
        return Number(stamp.replace('T', '')) * 1000 + Number(attempt);
    }
}
