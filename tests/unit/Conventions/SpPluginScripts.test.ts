import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NODE_SCRIPTS, READ_SCRIPT, STAT_SCRIPT, WRITE_ATOMIC_SCRIPT } from '../../../integrations/super-productivity/src/scripts';
import { createTempDir, type TempDir } from '../../support/TempDir';

const SPAWN_TRIGGER = /require\(['"](?!fs|path|os)|child_process|exec|spawn|eval|Function|process\.exit/u;

async function runDirectly(script: string, args: unknown[], home: string): Promise<unknown> {
    const sandbox = {
        require: (name: string): unknown => {
            if (name === 'fs') return fs;
            if (name === 'path') return path;
            if (name === 'os') return { ...os, homedir: () => home };
            throw new Error(`Module '${name}' is not allowed`);
        },
        console: { log: () => undefined, error: () => undefined },
        JSON,
        args,
        __result: undefined as unknown,
    };
    const context = createContext(sandbox);
    await (runInContext(`(async function() { const result = await (async function() { ${script} })(); __result = result; })()`, context, {
        timeout: 5000,
    }) as Promise<void>);
    return sandbox.__result;
}

describe('Super Productivity node scripts (§10.4, §10.9)', () => {
    let dir: TempDir;

    beforeEach(() => {
        dir = createTempDir();
    });

    afterEach(() => {
        dir.dispose();
    });

    it('never contain what makes Super Productivity spawn node, and require only fs, path and os', () => {
        expect(NODE_SCRIPTS).toHaveLength(3);
        for (const script of NODE_SCRIPTS) {
            expect(script).not.toMatch(SPAWN_TRIGGER);
            expect([...script.matchAll(/require\(['"]([^'"]+)['"]\)/gu)].map((match) => match[1]).sort()).toEqual(['fs', 'os', 'path']);
        }
    });

    it('run on the direct path, without process, Buffer or timers: stat, read and an atomic write under the home folder', async () => {
        const home = dir.join('home');
        const feed = ['Library', 'Application Support', 'Injust Releases', 'super-productivity', 'tasks.json'];
        expect(await runDirectly(STAT_SCRIPT, [feed], home)).toBeNull();
        fs.mkdirSync(path.join(home, ...feed.slice(0, -1)), { recursive: true });
        fs.writeFileSync(path.join(home, ...feed), '{"seq":1}');
        expect(await runDirectly(STAT_SCRIPT, [feed], home)).toMatchObject({ size: 9 });
        expect(await runDirectly(READ_SCRIPT, [feed], home)).toBe('{"seq":1}');
        const bridge = ['Library', 'Application Support', 'injust-releases-sp'];
        expect(await runDirectly(WRITE_ATOMIC_SCRIPT, [bridge, 'journal.json', '{"events":[]}', 'abc123'], home)).toBe(true);
        expect(fs.readFileSync(path.join(home, ...bridge, 'journal.json'), 'utf8')).toBe('{"events":[]}');
        expect(fs.readdirSync(path.join(home, ...bridge))).toEqual(['journal.json']);
    });

    it('refuse paths that climb out of the home folder', async () => {
        const home = dir.join('home');
        expect(await runDirectly(READ_SCRIPT, [['..', 'etc', 'passwd']], home)).toBeNull();
        expect(await runDirectly(WRITE_ATOMIC_SCRIPT, [['a/b'], 'journal.json', 'x', 's'], home)).toBe(false);
        expect(await runDirectly(WRITE_ATOMIC_SCRIPT, [['ok'], '../journal.json', 'x', 's'], home)).toBe(false);
    });
});
