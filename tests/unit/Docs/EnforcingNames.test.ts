import { readdirSync, readFileSync } from 'node:fs';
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

const documents = [
    'CLAUDE.md',
    ...readdirSync(join(ROOT, 'docs'), { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith('.md'))
        .map((name) => `docs/${name}`),
];

const repo = ['src', 'tests', 'integrations', 'eslint', 'scripts'].flatMap((top) =>
    readdirSync(join(ROOT, top), { recursive: true, encoding: 'utf8' }).map((name) => `${top}/${name}`),
);

const contexts = readdirSync(join(ROOT, 'src', 'main'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

const SOURCE_PATH = new RegExp(`^(?!.*://)(?!~)(?:\\S+\\.(?:ts|vue|css|sql)|(?:${contexts.join('|')}|<Context>)/\\S+)$`, 'u');

function pathEnd(path: string): RegExp {
    const source = path
        .replace(/\/$/u, '')
        .replace(/[.+^$()|[\]\\]/gu, '\\$&')
        .replace(/<[^>]*>/gu, '[^/]+')
        .replaceAll('*', '[^/]*');
    return new RegExp(`(?:^|/)${source}(?:\\.ts|\\.vue)?$`, 'u');
}

function spelledOut(path: string): string[] {
    const [group = '', names = ''] = /\{([^}]*)\}/u.exec(path) ?? [];
    return group === '' ? [path] : names.split(',').flatMap((name) => spelledOut(path.replace(group, name)));
}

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

    it('names files and folders that exist in CLAUDE.md and docs/', () => {
        const unresolved: string[] = [];
        let checked = 0;
        for (const document of documents) {
            const text = readFileSync(join(ROOT, document), 'utf8');
            for (const [, path = ''] of text.matchAll(/`([^`\s]+)`/gu)) {
                if (!SOURCE_PATH.test(path)) {
                    continue;
                }
                checked += 1;
                if (!spelledOut(path).every((name) => repo.some((entry) => pathEnd(name).test(entry)))) {
                    unresolved.push(`${document}: ${path}`);
                }
            }
        }
        expect(checked).toBeGreaterThan(0);
        expect(unresolved).toEqual([]);
    });
});
