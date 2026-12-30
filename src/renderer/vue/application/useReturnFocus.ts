import { createReturnFocus, type FocusTarget } from '../domain/ui/returnFocus';

const store = createReturnFocus();

function clearOnNextInteraction(): void {
    const clear = (): void => {
        store.clear();
        document.removeEventListener('pointerdown', clear, true);
        document.removeEventListener('keydown', clear, true);
    };
    document.addEventListener('pointerdown', clear, true);
    document.addEventListener('keydown', clear, true);
}

export function setReturnFocus(target: HTMLElement | null): void {
    store.set(target);
    if (target !== null) {
        clearOnNextInteraction();
    }
}

export function takeReturnFocus(): FocusTarget | null {
    return store.take();
}
