export function movePostFocus(event: KeyboardEvent): void {
    const target = event.target;
    if (
        !(target instanceof HTMLElement) ||
        !target.hasAttribute('data-post-row') ||
        (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    ) {
        return;
    }
    const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const all = [...(container?.querySelectorAll<HTMLElement>('[data-post-row]') ?? [])];
    const next = all[all.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}
