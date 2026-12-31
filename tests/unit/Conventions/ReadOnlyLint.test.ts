import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;

const BYPASSES = `import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { Worker } from 'node:worker_threads';

export async function probe(path: string): Promise<void> {
    const dynamic = await import('node:fs');
    dynamic.writeFileSync(path, 'x');
    createRequire(import.meta.url);
    process.getBuiltinModule('fs');
    globalThis.process.getBuiltinModule('fs');
    process.dlopen(module, path);
    new DatabaseSync(path).exec('VACUUM');
    new Worker(path);
    require('fs');
}
`;

async function messagesFor(filePath: string, code: string): Promise<string[]> {
    const eslint = new ESLint({ cwd: ROOT });
    const [result] = await eslint.lintText(code, { filePath: `${ROOT}${filePath}` });
    return (result?.messages ?? [])
        .filter((message) => message.ruleId?.startsWith('no-restricted') === true)
        .map((message) => `${String(message.line)} ${message.ruleId ?? ''}`);
}

describe('read-only layers (§5.9 rule 1)', () => {
    it('reports every way to reach a write API outside Infrastructure/{Persistence,Backup,System}', async () => {
        const reported = await messagesFor('src/main/Library/Infrastructure/Files/NodeFileSystem.ts', BYPASSES);
        expect(new Set(reported.map((entry) => Number(entry.split(' ')[0])))).toEqual(new Set([1, 2, 3, 6, 9, 10, 11, 14]));
    }, 60_000);

    it('keeps the stats file reader in a read-only layer', async () => {
        const reported = await messagesFor('src/main/Stats/Infrastructure/Files/NodeStatsFileReader.ts', BYPASSES);
        expect(new Set(reported.map((entry) => Number(entry.split(' ')[0])))).toEqual(new Set([1, 2, 3, 6, 9, 10, 11, 14]));
    }, 60_000);

    it('keeps the header probes read-only: their real source reaches no write API', async () => {
        for (const file of [
            'src/main/Library/Infrastructure/Files/NodeMediaHeaders.ts',
            'src/main/Library/Infrastructure/Files/CachedMediaHeaders.ts',
        ]) {
            expect(await messagesFor(file, readFileSync(`${ROOT}${file}`, 'utf8')), file).toEqual([]);
            expect(readFileSync(`${ROOT}${file}`, 'utf8')).not.toMatch(/\b(open|write|truncate|rm|unlink|rename)(Sync)?\(/u);
        }
    }, 60_000);

    it('lets the write-allowed layers use them', async () => {
        const reported = await messagesFor('src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase.ts', BYPASSES);
        expect(reported).toEqual([]);
    }, 60_000);
});
