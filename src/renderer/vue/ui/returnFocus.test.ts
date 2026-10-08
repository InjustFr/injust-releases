import { describe, expect, it } from 'vitest';
import { createReturnFocus } from './returnFocus';

const element = (isConnected = true) => ({
    isConnected,
    focused: 0,
    focus() {
        this.focused += 1;
    },
});

describe('return focus', () => {
    it('hands the menu trigger to the dialog the menu opened, once', () => {
        const store = createReturnFocus();
        const trigger = element();
        store.set(trigger);
        expect(store.take()).toBe(trigger);
        expect(store.take()).toBeNull();
    });

    it('forgets a target that left the page, or that the next interaction cleared', () => {
        const store = createReturnFocus();
        store.set(element(false));
        expect(store.take()).toBeNull();
        store.set(element());
        store.clear();
        expect(store.take()).toBeNull();
    });
});
