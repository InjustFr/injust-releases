import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
    choice,
    day,
    empty,
    httpsUrl,
    id,
    int,
    list,
    number,
    object,
    path,
    text,
    title,
} from '../../../../src/main/Shared/Presentation/Ipc/Payload';

const keys = (schema: v.GenericSchema, input: unknown): { path: string | null; key: string }[] =>
    (v.safeParse(schema, input).issues ?? []).map((issue) => ({ path: v.getDotPath(issue), key: issue.message }));

describe('Payload', () => {
    it('refuses unknown keys, missing keys and non-objects', () => {
        const schema = object({ title: title(5) });
        expect(keys(schema, { title: 'a', path: '/x' })).toEqual([{ path: 'path', key: 'unexpected_field' }]);
        expect(keys(schema, {})).toEqual([{ path: 'title', key: 'required' }]);
        expect(keys(schema, 'title')).toEqual([{ path: null, key: 'invalid_payload' }]);
        expect(keys(empty(), { path: '/Users/louis/Music' })).toEqual([{ path: 'path', key: 'unexpected_field' }]);
    });

    it('trims titles and counts code points', () => {
        expect(v.parse(title(5), '  abc  ')).toBe('abc');
        expect(keys(title(5), '   ')).toEqual([{ path: null, key: 'required' }]);
        expect(keys(title(2), '🎸🎸🎸')).toEqual([{ path: null, key: 'too_long' }]);
        expect(v.parse(title(2), '🎸🎸')).toBe('🎸🎸');
        expect(keys(text(3), 'abcd')).toEqual([{ path: null, key: 'too_long' }]);
    });

    it('checks ids, days, choices and numbers', () => {
        expect(keys(id(), '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F')).toEqual([]);
        expect(keys(id(), 'nope')).toEqual([{ path: null, key: 'invalid_id' }]);
        expect(keys(day(), '2026-10-08')).toEqual([]);
        expect(keys(day(), '08/10/2026')).toEqual([{ path: null, key: 'invalid_date' }]);
        expect(keys(choice(['en', 'fr']), 'de')).toEqual([{ path: null, key: 'invalid_choice' }]);
        expect(keys(int(1, 3), 4)).toEqual([{ path: null, key: 'invalid_number' }]);
        expect(keys(int(1, 3), 1.5)).toEqual([{ path: null, key: 'invalid_number' }]);
        expect(keys(number(), 142.5)).toEqual([]);
        expect(keys(number(), '142')).toEqual([{ path: null, key: 'invalid_number' }]);
        expect(keys(number(), Number.POSITIVE_INFINITY)).toEqual([{ path: null, key: 'invalid_number' }]);
    });

    it('checks paths, lists and https URLs', () => {
        expect(keys(path(), '/Users/louis/Music')).toEqual([]);
        expect(keys(path(), 'Music')).toEqual([{ path: null, key: 'invalid_path' }]);
        expect(keys(path(), `/${'a'.repeat(4096)}`)).toEqual([{ path: null, key: 'invalid_path' }]);
        expect(keys(list(id(), 1), ['01J9ZQ3W4X5Y6Z7A8B9C0D1E2F', '01J9ZQ3W4X5Y6Z7A8B9C0D1E2G'])).toEqual([
            { path: null, key: 'too_many' },
        ]);
        expect(keys(httpsUrl(), 'https://opensource.org/license/mit')).toEqual([]);
        expect(keys(httpsUrl(), 'http://example.com').map((issue) => issue.key)).toContain('invalid_url');
        expect(keys(httpsUrl(), 'file:///etc/passwd').map((issue) => issue.key)).toContain('invalid_url');
    });

    it('reports nested dot paths', () => {
        const schema = object({ target: object({ id: id() }) });
        expect(keys(schema, { target: { id: 'x' } })).toEqual([{ path: 'target.id', key: 'invalid_id' }]);
    });
});
