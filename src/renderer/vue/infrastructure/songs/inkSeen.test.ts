import { describe, expect, it } from 'vitest';
import { inkChanges } from '../../domain/songs/inkIn';
import { INK_SEEN_KEY, readInkSeen, writeInkSeen, type InkStore } from './inkSeen';

class MemoryStore implements InkStore {
    readonly values = new Map<string, string>();

    getItem(key: string): string | null {
        return this.values.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.values.set(key, value);
    }
}

const failing: InkStore = {
    getItem: () => {
        throw new Error('blocked');
    },
    setItem: () => {
        throw new Error('blocked');
    },
};

describe('inkSeen storage', () => {
    it('starts empty, then remembers the ink per song and merges later writes', () => {
        const store = new MemoryStore();
        expect(readInkSeen(store)).toEqual({});
        expect(writeInkSeen(store, [{ id: 'lsfu', ink: { ink: 1, final: true } }])).toBe(true);
        writeInkSeen(store, [{ id: 'snh', ink: { ink: 0.88, final: false } }]);
        expect(readInkSeen(store)).toEqual({ lsfu: { ink: 1, final: true }, snh: { ink: 0.88, final: false } });
    });

    it('drops malformed entries and ignores a malformed value', () => {
        const store = new MemoryStore();
        store.setItem(INK_SEEN_KEY, JSON.stringify({ good: { ink: 0.5, final: false }, bad: { ink: 'x' }, worse: 3 }));
        expect(readInkSeen(store)).toEqual({ good: { ink: 0.5, final: false } });
        store.setItem(INK_SEEN_KEY, '[1,2]');
        expect(readInkSeen(store)).toEqual({});
    });

    it('treats a storage that fails as "everything already seen"', () => {
        expect(readInkSeen(failing)).toBeNull();
        expect(readInkSeen(null)).toBeNull();
        expect(writeInkSeen(failing, [{ id: 'a', ink: { ink: 1, final: false } }])).toBe(false);
        expect(inkChanges([{ id: 'a', ink: { ink: 1, final: false } }], null)).toEqual([]);
    });
});
