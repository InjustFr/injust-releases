export interface Migration {
    version: number;
    name: string;
    sql: string;
}

export const MIGRATION_FILE = /^(\d{4})_([a-z0-9_]+)\.sql$/;

export const Migrations = {
    fromFiles(files: Readonly<Record<string, string>>): Migration[] {
        const migrations = Object.entries(files).map(([path, sql]) => {
            const fileName = path.split('/').pop() ?? path;
            const match = MIGRATION_FILE.exec(fileName);
            if (match === null) {
                throw new Error(`Migration file name must look like 0001_snake_description.sql: ${fileName}`);
            }
            const [, version, description] = match as unknown as [string, string, string];
            return { version: Number(version), name: description.replaceAll('_', ' '), sql };
        });
        migrations.sort((left, right) => left.version - right.version);
        migrations.forEach((migration, index) => {
            if (migration.version !== index + 1) {
                throw new Error(
                    `Migrations must be numbered 1..n without gaps, found ${String(migration.version)} at position ${String(index + 1)}.`,
                );
            }
        });
        return migrations;
    },
};
