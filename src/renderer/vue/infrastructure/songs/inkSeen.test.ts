import { describe, expect, it } from 'vitest';
import { INK_SEEN_KEY, inkChanges, inkStagger, inkTimeline, readInkSeen, writeInkSeen, type InkStore } from './inkSeen';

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

describe('inkChanges', () => {
    it('lists only the titles whose ink or final state changed, in order, and starts unseen songs at 0', () => {
        const seen = { a: { ink: 0.5, final: false }, b: { ink: 0.73, final: false }, c: { ink: 1, final: false } };
        const changes = inkChanges(
            [
                { id: 'a', ink: { ink: 0.5, final: false } },
                { id: 'b', ink: { ink: 0.88, final: false } },
                { id: 'c', ink: { ink: 1, final: true } },
                { id: 'd', ink: { ink: 0.34, final: false } },
                { id: 'e', ink: { ink: 0, final: false } },
            ],
            seen,
        );
        expect(changes.map((change) => [change.id, change.index, change.pressed, change.from.ink])).toEqual([
            ['b', 0, false, 0.73],
            ['c', 1, true, 1],
            ['d', 2, false, 0],
        ]);
    });
});

describe('ink-in timing', () => {
    it('staggers by 80 ms, at most 600 ms in all, and not at all for one title', () => {
        expect([inkStagger(0), inkStagger(1), inkStagger(2), inkStagger(5), inkStagger(16)]).toEqual([0, 0, 80, 80, 40]);
    });

    it('takes 1 200 ms for the demo EP on a first visit (four gaps, the ink, then the pressing)', () => {
        const tracks = [1, 0.88, 0.73, 0.5, 0.34].map((ink, index) => ({ id: String(index), ink: { ink, final: index === 0 } }));
        expect(inkTimeline(inkChanges(tracks, {}))).toEqual({ stagger: 80, total: 1200 });
        expect(inkTimeline([])).toEqual({ stagger: 0, total: 0 });
    });
});
