import { Migrations, type Migration } from './Migration';

const files = import.meta.glob<string>('./migrations/*.sql', { query: '?raw', import: 'default', eager: true });

export const SCHEMA_MIGRATIONS: readonly Migration[] = Migrations.fromFiles(files);

export const LATEST_SCHEMA_VERSION: number = SCHEMA_MIGRATIONS.at(-1)?.version ?? 0;
