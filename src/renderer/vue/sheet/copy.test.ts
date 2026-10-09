import { describe, expect, it } from 'vitest';
import { copyText } from './copy';

describe('Sheet copy (U14)', () => {
    it('writes exactly the copy text', async () => {
        const written: string[] = [];
        const ok = await copyText({ writeText: (text) => Promise.resolve(void written.push(text)) }, 'Untitled EP');
        expect(ok).toBe(true);
        expect(written).toEqual(['Untitled EP']);
    });

    it('reports a refused clipboard or no clipboard at all', async () => {
        expect(await copyText({ writeText: () => Promise.reject(new Error('denied')) }, 'x')).toBe(false);
        expect(await copyText(undefined, 'x')).toBe(false);
    });
});
