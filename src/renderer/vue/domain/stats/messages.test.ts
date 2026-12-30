import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('../../i18n/*/stats.json', { query: '?raw', import: 'default', eager: true });

function repeatedKeys(source: string): string[] {
    const repeated: string[] = [];
    const stack: Set<string>[] = [new Set()];
    for (const match of source.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*(\{)?|(\})/gu)) {
        if (match[3] === '}') {
            stack.pop();
            continue;
        }
        const key = match[1] ?? '';
        const level = stack.at(-1);
        if (level?.has(key) === true) {
            repeated.push(key);
        }
        level?.add(key);
        if (match[2] === '{') {
            stack.push(new Set());
        }
    }
    return repeated;
}

describe('stats messages', () => {
    it('finds a repeated key at any depth', () => {
        expect(repeatedKeys('{ "a": "x", "b": { "c": "y", "c": "z" }, "a": { "d": "w" } }')).toEqual(['c', 'a']);
    });

    it('never repeat a key, which JSON would silently drop', () => {
        expect(Object.keys(sources).length).toBe(2);
        for (const [path, source] of Object.entries(sources)) {
            expect(repeatedKeys(source), path).toEqual([]);
        }
    });
});
