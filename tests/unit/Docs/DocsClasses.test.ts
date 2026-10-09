import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MAIN = new URL('../../../src/main/', import.meta.url).pathname;
const DOCS = new URL('../../../docs/business/', import.meta.url).pathname;

const sources = readdirSync(MAIN, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .map((name) => join(MAIN, name));
const exported = new Set(
    sources.flatMap((file) => [
        basename(file, '.ts'),
        ...[...readFileSync(file, 'utf8').matchAll(/export (?:abstract )?(?:class|interface|const|function|type) ([A-Za-z_]+)/gu)].map(
            (match) => match[1] ?? '',
        ),
    ]),
);

function namedClasses(page: string): string[] {
    return readFileSync(join(DOCS, page), 'utf8')
        .split('\n')
        .flatMap((line) => {
            const at = line.lastIndexOf(' — ');
            return at === -1 ? [] : [line.slice(at + 3)];
        })
        .flatMap((tail) => [...tail.matchAll(/`([A-Z][A-Za-z]+)(?:::[a-zA-Z]+\([^`]*\))?`/gu)].map((match) => match[1] ?? ''));
}

describe('documentation names real code', () => {
    it.each(['publishing.md', 'tasks.md', 'stats.md'])('every class named after " — " in %s exists in src/main', (page) => {
        const names = namedClasses(page);
        expect(names.length).toBeGreaterThan(20);
        for (const name of names) {
            expect(exported.has(name), `${page}: ${name}`).toBe(true);
        }
    });
});
