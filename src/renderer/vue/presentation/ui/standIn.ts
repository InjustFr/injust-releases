const CONTROLS =
    ':is(a[href], button, input, textarea, [tabindex]):not([tabindex="-1"], :disabled, [aria-disabled="true"], [type="hidden"])';

function removalOf(node: Node, records: readonly MutationRecord[]): MutationRecord | null {
    let gone = node;
    let removal: MutationRecord | null = null;
    for (const record of records) {
        if ([...record.removedNodes].some((removed) => removed.contains(gone))) {
            removal = record;
            gone = record.target;
        }
    }
    return removal;
}

function siblingLeftBefore(removal: MutationRecord, records: readonly MutationRecord[]): Node | null {
    let sibling = removal.previousSibling;
    for (const record of records) {
        if (sibling !== null && [...record.removedNodes].some((removed) => removed === sibling)) {
            sibling = record.previousSibling;
        }
    }
    return sibling?.parentNode === removal.target ? sibling : null;
}

function nearestControl(parent: Element, before: Node | null): HTMLElement | null {
    const controls = [...parent.querySelectorAll<HTMLElement>(CONTROLS)].filter((control) =>
        control.checkVisibility({ visibilityProperty: true }),
    );
    const comesAfter = (control: HTMLElement): boolean =>
        before === null ||
        (!before.contains(control) && (before.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    return controls.find(comesAfter) ?? controls.at(-1) ?? null;
}

export function standInFor(gone: Element, records: readonly MutationRecord[], main: HTMLElement | null): HTMLElement | null {
    const removal = removalOf(gone, records);
    if (removal === null || !(removal.target instanceof Element) || !removal.target.isConnected) {
        return main;
    }
    let before = siblingLeftBefore(removal, records);
    for (let parent: Element | null = removal.target; parent !== null && !parent.contains(main); parent = parent.parentElement) {
        const control = nearestControl(parent, before);
        if (control !== null) {
            return control;
        }
        before = parent;
    }
    return main;
}
