export type Orientation = 'vertical' | 'horizontal';

const KEYS: Record<Orientation, { previous: string; next: string }> = {
    vertical: { previous: 'ArrowUp', next: 'ArrowDown' },
    horizontal: { previous: 'ArrowLeft', next: 'ArrowRight' },
};

export function rovingTarget(key: string, current: number, count: number, orientation: Orientation): number | null {
    if (count === 0) {
        return null;
    }
    const keys = KEYS[orientation];
    if (key === keys.previous) {
        return Math.max(0, current - 1);
    }
    if (key === keys.next) {
        return Math.min(count - 1, current + 1);
    }
    if (key === 'Home') {
        return 0;
    }
    if (key === 'End') {
        return count - 1;
    }
    return null;
}

export function isTyping(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
        return false;
    }
    return (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') !== null
    );
}

export function moveBetweenChecks(event: KeyboardEvent): void {
    const target = event.target;
    const list = event.currentTarget;
    if (!(target instanceof HTMLElement) || !(list instanceof HTMLElement) || target.getAttribute('role') !== 'checkbox') {
        return;
    }
    const checks = [...list.querySelectorAll<HTMLElement>('[role="checkbox"]:not([disabled])')];
    const next = rovingTarget(event.key, checks.indexOf(target), checks.length, 'vertical');
    if (next !== null) {
        event.preventDefault();
        checks[next]?.focus();
    }
}
