import { describe, expect, it } from 'vitest';
import { rememberLanguageChange, takeLanguageChange } from './languageNotice';

class MemoryStorage {
    private readonly items = new Map<string, string>();

    getItem(key: string): string | null {
        return this.items.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.items.set(key, value);
    }

    removeItem(key: string): void {
        this.items.delete(key);
    }
}

describe('languageNotice', () => {
    it('remembers a language change once', () => {
        const storage = new MemoryStorage();
        rememberLanguageChange(storage);
        expect(takeLanguageChange(storage)).toBe(true);
        expect(takeLanguageChange(storage)).toBe(false);
    });

    it('survives storage that is missing or throws', () => {
        const broken = {
            getItem: () => {
                throw new Error('denied');
            },
            setItem: () => {
                throw new Error('denied');
            },
            removeItem: () => {
                throw new Error('denied');
            },
        };
        expect(() => {
            rememberLanguageChange(broken);
        }).not.toThrow();
        expect(takeLanguageChange(broken)).toBe(false);
        expect(takeLanguageChange(null)).toBe(false);
    });
});
