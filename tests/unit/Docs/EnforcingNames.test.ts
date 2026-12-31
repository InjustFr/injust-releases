import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;
const DOCS = join(ROOT, 'docs', 'business');

const sources = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(ts|vue)$/u.test(name) && !name.endsWith('.test.ts'))
    .map((name) => ({ path: name, text: readFileSync(join(ROOT, 'src', name), 'utf8') }));

const pages = readdirSync(DOCS)
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({ name, text: readFileSync(join(DOCS, name), 'utf8') }));

const declarations = new Map(
    sources
        .toReversed()
        .flatMap((source) =>
            [...source.text.matchAll(/\b(?:class|const|interface|type|function)\s+(\w+)/gu)].map((match) => [match[1], source] as const),
        ),
);

const declared = (name: string): { path: string; text: string } | undefined =>
    declarations.get(name) ?? sources.find((source) => basename(source.path).replace(/\.(ts|vue)$/u, '') === name);

function enforcingNames(text: string): string[] {
    return text.split('\n').flatMap((line) => {
        const tail = line.includes(' — ') ? (line.split(' — ').at(-1) ?? '') : '';
        return [...tail.matchAll(/`([^`]+)`/gu)].map((match) => match[1] ?? '');
    });
}

describe('business rules documentation', () => {
    it('names enforcing classes, members and fields that exist in the code', () => {
        const unresolved: string[] = [];
        for (const page of pages) {
            for (const name of enforcingNames(page.text)) {
                const match = /^([A-Z][A-Za-z0-9]+)(?:(?:::|\.)([a-zA-Z0-9]+)(?:\(\))?)?$/u.exec(name);
                if (match === null) {
                    continue;
                }
                const source = declared(match[1] ?? '');
                const member = match[2];
                if (source === undefined || (member !== undefined && !new RegExp(`\\b${member}\\b`, 'u').test(source.text))) {
                    unresolved.push(`${page.name}: ${name}`);
                }
            }
        }
        expect(unresolved).toEqual([]);
    });

    it('points the glossary at code paths that exist', () => {
        const readme = pages.find((page) => page.name === 'README.md')?.text ?? '';
        const paths = [...readme.matchAll(/`([A-Z][A-Za-z]+\/(?:Domain|Application)\/[A-Za-z/]+)`/gu)].map((match) => match[1] ?? '');
        expect(paths.length).toBeGreaterThan(0);
        for (const path of paths) {
            const file = join(ROOT, 'src', 'main', path);
            expect(existsSync(`${file}.ts`) || existsSync(file), path).toBe(true);
        }
    });
});
