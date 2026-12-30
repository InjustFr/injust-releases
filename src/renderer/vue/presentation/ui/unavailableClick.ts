export function ignoreWhenUnavailable(event: Event): void {
    if ((event.currentTarget as Element | null)?.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
}
